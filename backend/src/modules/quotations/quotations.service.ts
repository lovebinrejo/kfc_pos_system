import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { emitToBranch } from '../../sockets';
import { generateQuotationNumber } from './quotations.helpers';
import { generateOrderNumber, prepareOrderItems, recalculateOrderTotals } from '../orders/orders.helpers';
import type { ConvertQuotationInput, CreateQuotationInput } from '@pos/shared';

const quotationInclude = {
  customer: true,
  items: { include: { product: true, variant: true } },
} as const;

function isPastValidity(quotation: { validUntil: Date | null }): boolean {
  return !!quotation.validUntil && quotation.validUntil < new Date();
}

/** Lazily flips DRAFT/SENT quotations past their validUntil date to EXPIRED. Called wherever a quotation is read. */
async function withLiveStatus<T extends { id: string; status: string; validUntil: Date | null }>(quotation: T): Promise<T> {
  if ((quotation.status === 'DRAFT' || quotation.status === 'SENT') && isPastValidity(quotation)) {
    return { ...quotation, status: 'EXPIRED' } as T;
  }
  return quotation;
}

export async function listQuotations(branchId: string) {
  const quotations = await prisma.quotation.findMany({
    where: { branchId },
    include: quotationInclude,
    orderBy: { createdAt: 'desc' },
  });
  return Promise.all(quotations.map(withLiveStatus));
}

export async function getQuotation(id: string) {
  const quotation = await prisma.quotation.findUnique({ where: { id }, include: quotationInclude });
  if (!quotation) throw AppError.notFound('Quotation not found');
  return withLiveStatus(quotation);
}

export async function createQuotation(branchId: string, userId: string, input: CreateQuotationInput) {
  let customerId: string | undefined;
  if (input.customerPhone) {
    const customer = await prisma.customer.findUnique({ where: { phone: input.customerPhone } });
    if (!customer) throw AppError.badRequest('No customer with this phone number', 'CUSTOMER_NOT_FOUND');
    customerId = customer.id;
  }

  const preparedItems = await prepareOrderItems(input.items);
  const subtotal = preparedItems.reduce((sum, i) => sum.add(i.lineTotal), new Prisma.Decimal(0));

  const products = await prisma.product.findMany({
    where: { id: { in: preparedItems.map((i) => i.productId) } },
    include: { taxGroup: { include: { components: true } } },
  });
  const productById = new Map(products.map((p) => [p.id, p]));

  const taxTotal = preparedItems.reduce((sum, item) => {
    const components = productById.get(item.productId)?.taxGroup?.components ?? [];
    const itemTax = components.reduce((s, c) => s.add(item.lineTotal.mul(c.ratePercent).div(100)), new Prisma.Decimal(0));
    return sum.add(itemTax);
  }, new Prisma.Decimal(0));

  const quotation = await prisma.quotation.create({
    data: {
      branchId,
      quotationNumber: generateQuotationNumber(),
      customerId,
      validUntil: input.validUntil ? new Date(input.validUntil) : undefined,
      notes: input.notes,
      subtotal,
      taxTotal: taxTotal.toDecimalPlaces(2),
      grandTotal: subtotal.add(taxTotal).toDecimalPlaces(2),
      createdByUserId: userId,
      items: {
        create: preparedItems.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
          specialInstructions: item.specialInstructions,
          modifiersJson: item.modifiers.map((m) => ({
            modifierOptionId: m.modifierOptionId,
            priceDelta: m.priceDelta.toString(),
          })) as Prisma.InputJsonValue,
        })),
      },
    },
    include: quotationInclude,
  });

  emitToBranch(branchId, 'quotation.updated', { quotationId: quotation.id });
  return quotation;
}

async function requireStatus(id: string, allowed: string[]) {
  const quotation = await getQuotation(id);
  if (!allowed.includes(quotation.status)) {
    throw AppError.conflict(`Quotation must be ${allowed.join(' or ')} for this action (currently ${quotation.status})`);
  }
  return quotation;
}

export async function sendQuotation(id: string) {
  await requireStatus(id, ['DRAFT']);
  const updated = await prisma.quotation.update({ where: { id }, data: { status: 'SENT' }, include: quotationInclude });
  emitToBranch(updated.branchId, 'quotation.updated', { quotationId: id });
  return updated;
}

export async function acceptQuotation(id: string) {
  await requireStatus(id, ['SENT']);
  const updated = await prisma.quotation.update({ where: { id }, data: { status: 'ACCEPTED' }, include: quotationInclude });
  emitToBranch(updated.branchId, 'quotation.updated', { quotationId: id });
  return updated;
}

export async function convertQuotationToOrder(id: string, userId: string, input: ConvertQuotationInput) {
  const quotation = await requireStatus(id, ['DRAFT', 'SENT', 'ACCEPTED']);

  const shift = await prisma.shift.findUnique({ where: { id: input.shiftId } });
  if (!shift || shift.status !== 'OPEN') throw AppError.badRequest('Shift is not open', 'SHIFT_NOT_OPEN');
  if (shift.terminalId !== input.terminalId) throw AppError.badRequest('Shift does not belong to this terminal', 'SHIFT_TERMINAL_MISMATCH');

  if (input.type === 'DINE_IN') {
    if (!input.tableId) throw AppError.badRequest('tableId is required for dine-in orders', 'TABLE_REQUIRED');
    const activeOnTable = await prisma.order.findFirst({
      where: { tableId: input.tableId, status: { notIn: ['COMPLETED', 'CANCELLED', 'VOIDED'] } },
    });
    if (activeOnTable) throw AppError.conflict('This table already has an active order', 'TABLE_HAS_ACTIVE_ORDER');
  }

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        branchId: quotation.branchId,
        orderNumber: generateOrderNumber(),
        type: input.type,
        status: 'DRAFT',
        tableId: input.tableId,
        customerId: quotation.customerId,
        terminalId: input.terminalId,
        shiftId: input.shiftId,
        createdByUserId: userId,
        idempotencyKey: `quotation:${quotation.id}`,
        notes: quotation.notes,
        subtotal: quotation.subtotal,
        grandTotal: quotation.grandTotal,
        items: {
          create: quotation.items.map((item) => {
            const modifiers = (item.modifiersJson as { modifierOptionId: string; priceDelta: string }[] | null) ?? [];
            return {
              productId: item.productId,
              variantId: item.variantId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              lineTotal: item.lineTotal,
              specialInstructions: item.specialInstructions,
              modifiers: { create: modifiers.map((m) => ({ modifierOptionId: m.modifierOptionId, priceDelta: m.priceDelta })) },
            };
          }),
        },
        statusHistory: { create: { toStatus: 'DRAFT', changedByUserId: userId } },
      },
    });

    await recalculateOrderTotals(tx, created.id);

    if (input.type === 'DINE_IN' && input.tableId) {
      await tx.restaurantTable.update({ where: { id: input.tableId }, data: { status: 'OCCUPIED' } });
    }

    await tx.quotation.update({ where: { id }, data: { status: 'CONVERTED', convertedOrderId: created.id } });

    return created;
  });

  emitToBranch(quotation.branchId, 'quotation.updated', { quotationId: id });
  emitToBranch(quotation.branchId, 'order.updated', { orderId: order.id });
  return getQuotation(id);
}
