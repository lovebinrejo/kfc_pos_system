import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { emitToBranch, emitToKitchenStation } from '../../sockets';
import { printProvider } from '../../common/adapters/print';
import { deductStockForFiredItems } from '../ingredients/stockDeduction.helper';
import { notifyLowStock } from '../ingredients/lowStock.helper';
import type { UpdateKotItemStatusInput, UpdateKotStatusInput } from '@pos/shared';

const kotInclude = {
  order: { select: { id: true, orderNumber: true, type: true, branchId: true, table: { select: { code: true } } } },
  items: { include: { orderItem: { include: { product: true, variant: true } } } },
} as const;

export function listKotQueue(branchId: string, station = 'KITCHEN') {
  return prisma.kOT.findMany({
    where: { station, status: { notIn: ['SERVED'] }, order: { branchId } },
    include: kotInclude,
    orderBy: { createdAt: 'asc' },
  });
}

export async function fireKot(orderId: string, userId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw AppError.notFound('Order not found');
  if (['COMPLETED', 'CANCELLED', 'VOIDED'].includes(order.status)) {
    throw AppError.badRequest('Cannot fire a KOT for a finalized order', 'ORDER_FINALIZED');
  }

  const pendingItems = await prisma.orderItem.findMany({
    where: { orderId, isVoided: false, kotStatus: 'PENDING' },
    include: { product: true },
  });
  if (pendingItems.length === 0) throw AppError.badRequest('No pending items to fire', 'NOTHING_TO_FIRE');

  const lastKot = await prisma.kOT.findFirst({ where: { orderId }, orderBy: { kotNumber: 'desc' } });
  const kotNumber = (lastKot?.kotNumber ?? 0) + 1;

  let touchedIngredientIds: string[] = [];

  const kot = await prisma.$transaction(async (tx) => {
    const created = await tx.kOT.create({
      data: {
        orderId,
        kotNumber,
        station: 'KITCHEN',
        items: { create: pendingItems.map((item) => ({ orderItemId: item.id, quantity: item.quantity })) },
      },
      include: kotInclude,
    });

    await tx.orderItem.updateMany({ where: { id: { in: pendingItems.map((i) => i.id) } }, data: { kotStatus: 'FIRED' } });

    touchedIngredientIds = await deductStockForFiredItems(tx, order.branchId, pendingItems, userId);

    if (order.status === 'DRAFT') {
      await tx.order.update({ where: { id: orderId }, data: { status: 'IN_KITCHEN' } });
      await tx.orderStatusHistory.create({ data: { orderId, fromStatus: 'DRAFT', toStatus: 'IN_KITCHEN', changedByUserId: userId } });
    }

    return created;
  });

  for (const ingredientId of touchedIngredientIds) {
    await notifyLowStock(await prisma.ingredient.findUniqueOrThrow({ where: { id: ingredientId } }));
  }

  await printProvider.printKot({
    kotNumber: kot.kotNumber,
    station: kot.station,
    orderNumber: kot.order.orderNumber,
    items: kot.items.map((i) => ({
      name: i.orderItem.variant ? `${i.orderItem.product.name} (${i.orderItem.variant.name})` : i.orderItem.product.name,
      quantity: i.quantity,
      specialInstructions: i.orderItem.specialInstructions ?? undefined,
    })),
  });

  emitToKitchenStation(order.branchId, kot.station, 'kot.new', { kotId: kot.id, orderId });
  emitToBranch(order.branchId, 'order.updated', { orderId });

  return kot;
}

async function maybeMarkOrderReady(orderId: string) {
  const remaining = await prisma.orderItem.count({
    where: { orderId, isVoided: false, kotStatus: 'FIRED', kotItems: { some: { status: { notIn: ['READY', 'SERVED'] } } } },
  });
  if (remaining > 0) return;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (order && order.status === 'IN_KITCHEN') {
    await prisma.order.update({ where: { id: orderId }, data: { status: 'READY' } });
    await prisma.orderStatusHistory.create({ data: { orderId, fromStatus: 'IN_KITCHEN', toStatus: 'READY', changedByUserId: order.createdByUserId } });
    emitToBranch(order.branchId, 'order.updated', { orderId });
  }
}

export async function updateKotStatus(kotId: string, input: UpdateKotStatusInput) {
  const kot = await prisma.kOT.findUnique({ where: { id: kotId }, include: { order: true, items: true } });
  if (!kot) throw AppError.notFound('KOT not found');

  await prisma.$transaction(async (tx) => {
    await tx.kOT.update({ where: { id: kotId }, data: { status: input.status } });
    if (input.status === 'READY' || input.status === 'SERVED') {
      await tx.kOTItem.updateMany({ where: { kotId }, data: { status: input.status } });
    }
  });

  emitToKitchenStation(kot.order.branchId, kot.station, 'kot.status.updated', { kotId, status: input.status });
  emitToBranch(kot.order.branchId, 'order.updated', { orderId: kot.orderId });
  await maybeMarkOrderReady(kot.orderId);

  return prisma.kOT.findUniqueOrThrow({ where: { id: kotId }, include: kotInclude });
}

export async function updateKotItemStatus(kotItemId: string, input: UpdateKotItemStatusInput) {
  const kotItem = await prisma.kOTItem.findUnique({ where: { id: kotItemId }, include: { kot: { include: { order: true } } } });
  if (!kotItem) throw AppError.notFound('KOT item not found');

  await prisma.kOTItem.update({ where: { id: kotItemId }, data: { status: input.status } });

  emitToKitchenStation(kotItem.kot.order.branchId, kotItem.kot.station, 'kot.status.updated', { kotId: kotItem.kotId });
  await maybeMarkOrderReady(kotItem.kot.orderId);

  return prisma.kOTItem.findUniqueOrThrow({ where: { id: kotItemId } });
}
