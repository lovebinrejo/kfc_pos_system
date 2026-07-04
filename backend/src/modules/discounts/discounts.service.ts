import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { emitToBranch, emitToTerminal } from '../../sockets';
import { recalculateOrderTotals } from '../orders/orders.helpers';
import type { CreateDiscountInput, UpdateDiscountInput } from '@pos/shared';

export function listDiscounts() {
  return prisma.discount.findMany({ orderBy: { name: 'asc' }, include: { targetProduct: true, targetCategory: true } });
}

export async function createDiscount(input: CreateDiscountInput) {
  if (input.code) {
    const existing = await prisma.discount.findUnique({ where: { code: input.code } });
    if (existing) throw AppError.conflict('A discount with this code already exists');
  }
  return prisma.discount.create({ data: input });
}

export async function updateDiscount(id: string, input: UpdateDiscountInput) {
  const discount = await prisma.discount.findUnique({ where: { id } });
  if (!discount) throw AppError.notFound('Discount not found');
  return prisma.discount.update({ where: { id }, data: input });
}

async function resolveDiscount(codeOrId: { code?: string; discountId?: string }) {
  const discount = codeOrId.discountId
    ? await prisma.discount.findUnique({ where: { id: codeOrId.discountId } })
    : await prisma.discount.findUnique({ where: { code: codeOrId.code } });

  if (!discount || !discount.isActive) throw AppError.badRequest('Discount not found or inactive', 'DISCOUNT_INVALID');

  const now = new Date();
  if (discount.startDate && now < discount.startDate) throw AppError.badRequest('Discount is not active yet', 'DISCOUNT_NOT_STARTED');
  if (discount.endDate && now > discount.endDate) throw AppError.badRequest('Discount has expired', 'DISCOUNT_EXPIRED');

  return discount;
}

async function assertUsageLimits(discount: { id: string; usageLimitTotal: number | null; usageLimitPerCustomer: number | null }, customerId: string | null) {
  if (discount.usageLimitTotal) {
    const totalUses = await prisma.orderDiscount.count({
      where: { discountId: discount.id, order: { status: { notIn: ['CANCELLED', 'VOIDED'] } } },
    });
    if (totalUses >= discount.usageLimitTotal) throw AppError.badRequest('Discount usage limit reached', 'USAGE_LIMIT_REACHED');
  }
  if (discount.usageLimitPerCustomer && customerId) {
    const customerUses = await prisma.orderDiscount.count({
      where: { discountId: discount.id, order: { customerId, status: { notIn: ['CANCELLED', 'VOIDED'] } } },
    });
    if (customerUses >= discount.usageLimitPerCustomer) {
      throw AppError.badRequest('You have already used this discount', 'CUSTOMER_USAGE_LIMIT_REACHED');
    }
  }
}

async function computeDiscountAmount(
  discount: {
    kind: string;
    value: Prisma.Decimal;
    appliesTo: string;
    targetProductId: string | null;
    targetCategoryId: string | null;
    maxDiscountAmount: Prisma.Decimal | null;
    buyQuantity: number | null;
    getQuantity: number | null;
    getDiscountPercent: Prisma.Decimal | null;
  },
  orderId: string,
): Promise<Prisma.Decimal> {
  const items = await prisma.orderItem.findMany({
    where: { orderId, isVoided: false },
    include: { product: true },
  });
  const subtotal = items.reduce((sum, i) => sum.add(i.lineTotal), new Prisma.Decimal(0));

  const applicableItems =
    discount.appliesTo === 'PRODUCT'
      ? items.filter((i) => i.productId === discount.targetProductId)
      : discount.appliesTo === 'CATEGORY'
        ? items.filter((i) => i.product.categoryId === discount.targetCategoryId)
        : items;

  const base = applicableItems.reduce((sum, i) => sum.add(i.lineTotal), new Prisma.Decimal(0));

  if (discount.kind === 'PERCENTAGE') {
    let amount = base.mul(discount.value).div(100);
    if (discount.maxDiscountAmount && amount.greaterThan(discount.maxDiscountAmount)) amount = discount.maxDiscountAmount;
    return amount.toDecimalPlaces(2);
  }

  if (discount.kind === 'FLAT') {
    const amount = discount.value.greaterThan(base) ? base : discount.value;
    return amount.toDecimalPlaces(2);
  }

  if (discount.kind === 'BOGO') {
    if (!discount.buyQuantity || !discount.getQuantity) return new Prisma.Decimal(0);
    const targetQty = applicableItems.reduce((sum, i) => sum + i.quantity, 0);
    const groupSize = discount.buyQuantity + discount.getQuantity;
    const freeUnits = Math.floor(targetQty / groupSize) * discount.getQuantity;
    if (freeUnits === 0) return new Prisma.Decimal(0);
    const unitPrice = applicableItems[0]?.unitPrice ?? new Prisma.Decimal(0);
    const percent = discount.getDiscountPercent ?? new Prisma.Decimal(100);
    return unitPrice.mul(freeUnits).mul(percent).div(100).toDecimalPlaces(2);
  }

  void subtotal;
  return new Prisma.Decimal(0);
}

export async function applyDiscount(
  orderId: string,
  userId: string,
  input: { code?: string; discountId?: string },
  officerApproval?: { userId: string },
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw AppError.notFound('Order not found');
  if (['COMPLETED', 'CANCELLED', 'VOIDED'].includes(order.status)) {
    throw AppError.badRequest('Cannot apply a discount to a finalized order', 'ORDER_FINALIZED');
  }

  const discount = await resolveDiscount(input);
  if (discount.minOrderAmount && order.subtotal.lessThan(discount.minOrderAmount)) {
    throw AppError.badRequest(`Order must be at least ${discount.minOrderAmount} to use this discount`, 'MIN_ORDER_NOT_MET');
  }
  await assertUsageLimits(discount, order.customerId);

  const amount = await computeDiscountAmount(discount, orderId);
  if (amount.lessThanOrEqualTo(0)) throw AppError.badRequest('This discount does not apply to the current order', 'DISCOUNT_NOT_APPLICABLE');

  if (discount.autoApproveUnderAmount && amount.greaterThan(discount.autoApproveUnderAmount) && !officerApproval) {
    throw AppError.forbidden('This discount amount requires officer approval', 'OFFICER_APPROVAL_REQUIRED');
  }

  await prisma.$transaction(async (tx) => {
    await tx.orderDiscount.create({
      data: { orderId, discountId: discount.id, amount, approvedByUserId: officerApproval?.userId },
    });
    await recalculateOrderTotals(tx, orderId);
  });

  emitToBranch(order.branchId, 'order.updated', { orderId });
  emitToTerminal(order.terminalId, 'order.updated', { orderId });
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } });
}

export async function removeDiscount(orderId: string, orderDiscountId: string) {
  const orderDiscount = await prisma.orderDiscount.findUnique({ where: { id: orderDiscountId } });
  if (!orderDiscount || orderDiscount.orderId !== orderId) throw AppError.notFound('Applied discount not found');

  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });

  await prisma.$transaction(async (tx) => {
    await tx.orderDiscount.delete({ where: { id: orderDiscountId } });
    await recalculateOrderTotals(tx, orderId);
  });

  emitToBranch(order.branchId, 'order.updated', { orderId });
  emitToTerminal(order.terminalId, 'order.updated', { orderId });
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } });
}
