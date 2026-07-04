import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { emitToBranch, emitToTerminal } from '../../sockets';
import { generateOrderNumber, prepareOrderItems, recalculateOrderTotals } from './orders.helpers';
import { requestOtp, verifyOtp } from '../otp/otp.service';
import type { AddOrderItemsInput, CreateOrderInput, VoidOrderInput, VoidOrderItemInput } from '@pos/shared';

const orderInclude = {
  table: true,
  terminal: true,
  customer: true,
  items: {
    where: { isVoided: false },
    include: { product: true, variant: true, modifiers: { include: { modifierOption: true } } },
  },
  kots: { include: { items: true } },
  discounts: { include: { discount: true } },
} as const;

export function listOrders(branchId: string, status?: string) {
  return prisma.order.findMany({
    where: { branchId, status: status as never },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}

export async function getOrder(id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw AppError.notFound('Order not found');
  return order;
}

export function getActiveOrderForTable(tableId: string) {
  return prisma.order.findFirst({
    where: { tableId, status: { notIn: ['COMPLETED', 'CANCELLED', 'VOIDED'] } },
    include: orderInclude,
  });
}

async function assertNoActiveOrderOnTable(tableId: string) {
  const active = await prisma.order.findFirst({
    where: { tableId, status: { notIn: ['COMPLETED', 'CANCELLED', 'VOIDED'] } },
  });
  if (active) {
    throw AppError.conflict('This table already has an active order — add items to it instead of starting a new one', 'TABLE_HAS_ACTIVE_ORDER');
  }
}

export async function createOrder(branchId: string, userId: string, input: CreateOrderInput) {
  const existing = await prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: orderInclude });
  if (existing) return existing;

  const shift = await prisma.shift.findUnique({ where: { id: input.shiftId } });
  if (!shift || shift.status !== 'OPEN') throw AppError.badRequest('Shift is not open', 'SHIFT_NOT_OPEN');
  if (shift.terminalId !== input.terminalId) throw AppError.badRequest('Shift does not belong to this terminal', 'SHIFT_TERMINAL_MISMATCH');

  if (input.type === 'DINE_IN') {
    if (!input.tableId) throw AppError.badRequest('tableId is required for dine-in orders', 'TABLE_REQUIRED');
    await assertNoActiveOrderOnTable(input.tableId);
  }

  const preparedItems = await prepareOrderItems(input.items);
  const subtotal = preparedItems.reduce((sum, i) => sum.add(i.lineTotal), new Prisma.Decimal(0));

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        branchId,
        orderNumber: generateOrderNumber(),
        type: input.type,
        status: 'DRAFT',
        tableId: input.tableId,
        customerId: input.customerId,
        terminalId: input.terminalId,
        shiftId: input.shiftId,
        createdByUserId: userId,
        idempotencyKey: input.idempotencyKey,
        notes: input.notes,
        subtotal,
        grandTotal: subtotal,
        items: {
          create: preparedItems.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.lineTotal,
            specialInstructions: item.specialInstructions,
            modifiers: { create: item.modifiers },
          })),
        },
        statusHistory: { create: { toStatus: 'DRAFT', changedByUserId: userId } },
      },
      include: orderInclude,
    });

    await recalculateOrderTotals(tx, created.id);

    if (input.type === 'DINE_IN' && input.tableId) {
      await tx.restaurantTable.update({ where: { id: input.tableId }, data: { status: 'OCCUPIED' } });
    }

    return tx.order.findUniqueOrThrow({ where: { id: created.id }, include: orderInclude });
  });

  emitToBranch(branchId, 'order.updated', { orderId: order.id });
  emitToTerminal(input.terminalId, 'order.updated', { orderId: order.id });

  return order;
}

export async function addOrderItems(orderId: string, input: AddOrderItemsInput) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw AppError.notFound('Order not found');
  if (['COMPLETED', 'CANCELLED', 'VOIDED'].includes(order.status)) {
    throw AppError.badRequest('Cannot add items to a finalized order', 'ORDER_FINALIZED');
  }

  const preparedItems = await prepareOrderItems(input.items);

  await prisma.$transaction(async (tx) => {
    for (const item of preparedItems) {
      await tx.orderItem.create({
        data: {
          orderId,
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
          specialInstructions: item.specialInstructions,
          modifiers: { create: item.modifiers },
        },
      });
    }

    await recalculateOrderTotals(tx, orderId);
  });

  const updated = await getOrder(orderId);
  emitToBranch(order.branchId, 'order.updated', { orderId });
  emitToTerminal(order.terminalId, 'order.updated', { orderId });
  return updated;
}

export async function voidOrderItem(
  orderId: string,
  itemId: string,
  input: VoidOrderItemInput,
  userId: string,
  officerApproval?: { userId: string },
) {
  const item = await prisma.orderItem.findUnique({ where: { id: itemId } });
  if (!item || item.orderId !== orderId) throw AppError.notFound('Order item not found');
  if (item.isVoided) throw AppError.badRequest('Item is already voided', 'ITEM_ALREADY_VOIDED');

  if (item.kotStatus === 'FIRED' && !officerApproval) {
    throw AppError.forbidden('This item has already been sent to the kitchen — an officer must approve voiding it', 'OFFICER_APPROVAL_REQUIRED');
  }

  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });

  await prisma.$transaction(async (tx) => {
    await tx.orderItem.update({
      where: { id: itemId },
      data: { isVoided: true, voidReason: input.reason, voidedByUserId: officerApproval?.userId ?? userId },
    });
    await recalculateOrderTotals(tx, orderId);
  });

  const updated = await getOrder(orderId);
  emitToBranch(order.branchId, 'order.updated', { orderId });
  emitToTerminal(order.terminalId, 'order.updated', { orderId });
  return updated;
}

export async function voidOrder(orderId: string, input: VoidOrderInput, userId: string, officerApproval?: { userId: string }) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { kots: true } });
  if (!order) throw AppError.notFound('Order not found');
  if (['COMPLETED', 'CANCELLED', 'VOIDED'].includes(order.status)) {
    throw AppError.badRequest('Order is already finalized', 'ORDER_FINALIZED');
  }

  const hasFiredKots = order.kots.length > 0;
  if (hasFiredKots && !officerApproval) {
    throw AppError.forbidden('This order has already been sent to the kitchen — an officer must approve voiding it', 'OFFICER_APPROVAL_REQUIRED');
  }

  const newStatus = hasFiredKots ? 'VOIDED' : 'CANCELLED';

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: newStatus,
        voidReason: input.reason,
        voidApprovedByUserId: officerApproval?.userId,
      },
    });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: order.status, toStatus: newStatus, changedByUserId: userId } });

    if (order.tableId) {
      await tx.restaurantTable.update({ where: { id: order.tableId }, data: { status: 'CLEANING' } });
    }
  });

  const updated = await getOrder(orderId);
  emitToBranch(order.branchId, 'order.updated', { orderId });
  emitToTerminal(order.terminalId, 'order.updated', { orderId });
  if (order.tableId) emitToBranch(order.branchId, 'table.status.changed', { tableId: order.tableId, status: 'CLEANING' });
  return updated;
}

export async function markOrderServed(orderId: string, userId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw AppError.notFound('Order not found');
  if (!['IN_KITCHEN', 'READY'].includes(order.status)) {
    throw AppError.badRequest('Order must be in progress or ready to mark it served', 'INVALID_STATUS_TRANSITION');
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { status: 'SERVED' } });
    await tx.orderStatusHistory.create({ data: { orderId, fromStatus: order.status, toStatus: 'SERVED', changedByUserId: userId } });
  });

  const updated = await getOrder(orderId);
  emitToBranch(order.branchId, 'order.updated', { orderId });
  emitToTerminal(order.terminalId, 'order.updated', { orderId });
  return updated;
}

export async function requestOrderOtp(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { customer: true } });
  if (!order) throw AppError.notFound('Order not found');
  if (!order.customer) throw AppError.badRequest('Order has no customer to verify', 'NO_CUSTOMER');

  return requestOtp(order.customer.phone, 'BILLING_VERIFICATION', orderId);
}

export async function verifyOrderOtp(orderId: string, code: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { customer: true } });
  if (!order) throw AppError.notFound('Order not found');
  if (!order.customer) throw AppError.badRequest('Order has no customer to verify', 'NO_CUSTOMER');

  await verifyOtp(order.customer.phone, code, 'BILLING_VERIFICATION', orderId);
  return { verified: true };
}
