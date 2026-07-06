import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { emitToBranch } from '../../sockets';
import { notify } from '../notifications/notifications.service';
import { postJournalEntry } from '../accounting/accounting.service';
import type { CreateExchangeInput, CreateReturnInput } from '@pos/shared';

type Tx = Prisma.TransactionClient;

const REFUND_METHOD_ACCOUNTS: Record<string, string> = {
  CASH: '1000-CASH',
  CARD: '1010-CARD-CLEARING',
  UPI: '1020-UPI-CLEARING',
  WALLET: '1030-WALLET-CLEARING',
  GIFT_CARD: '2100-GIFT-CARD-LIABILITY',
  LOYALTY_POINTS: '2200-LOYALTY-POINTS-LIABILITY',
};

const returnInclude = {
  order: true,
  invoice: true,
  items: { include: { orderItem: { include: { product: true } } } },
  refund: true,
  exchange: true,
} as const;

export function listReturns(branchId: string) {
  return prisma.return.findMany({
    where: { order: { branchId } },
    include: returnInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getReturn(id: string) {
  const ret = await prisma.return.findUnique({ where: { id }, include: returnInclude });
  if (!ret) throw AppError.notFound('Return not found');
  return ret;
}

export async function createReturn(userId: string, input: CreateReturnInput) {
  const order = await prisma.order.findUnique({ where: { id: input.orderId } });
  if (!order) throw AppError.notFound('Order not found');
  if (order.status !== 'COMPLETED') throw AppError.badRequest('Only completed orders can be returned', 'ORDER_NOT_COMPLETED');

  const invoice = await prisma.invoice.findFirst({ where: { orderId: order.id }, orderBy: { issuedAt: 'desc' } });
  if (!invoice) throw AppError.badRequest('Order has no invoice to return against', 'NO_INVOICE');

  const orderItemIds = input.items.map((i) => i.orderItemId);
  const orderItems = await prisma.orderItem.findMany({ where: { id: { in: orderItemIds } } });
  const orderItemById = new Map(orderItems.map((i) => [i.id, i]));

  const existingReturnItems = await prisma.returnItem.findMany({
    where: { orderItemId: { in: orderItemIds }, return: { status: { not: 'REJECTED' } } },
  });
  const alreadyReturnedByItem = new Map<string, number>();
  for (const ri of existingReturnItems) {
    alreadyReturnedByItem.set(ri.orderItemId, (alreadyReturnedByItem.get(ri.orderItemId) ?? 0) + ri.quantity);
  }

  const preparedItems = input.items.map((reqItem) => {
    const orderItem = orderItemById.get(reqItem.orderItemId);
    if (!orderItem || orderItem.orderId !== order.id) {
      throw AppError.badRequest(`Order item ${reqItem.orderItemId} not found on this order`, 'ORDER_ITEM_NOT_FOUND');
    }
    const alreadyReturned = alreadyReturnedByItem.get(orderItem.id) ?? 0;
    if (alreadyReturned + reqItem.quantity > orderItem.quantity) {
      throw AppError.badRequest(
        `Cannot return more than the ${orderItem.quantity} ordered for this item`,
        'RETURN_QUANTITY_EXCEEDS_ORDERED',
      );
    }
    const amount = orderItem.unitPrice.mul(reqItem.quantity).toDecimalPlaces(2);
    return { orderItemId: orderItem.id, quantity: reqItem.quantity, decision: reqItem.decision, amount };
  });

  const ret = await prisma.return.create({
    data: {
      orderId: order.id,
      invoiceId: invoice.id,
      reason: input.reason,
      createdByUserId: userId,
      items: { create: preparedItems },
    },
    include: returnInclude,
  });

  emitToBranch(order.branchId, 'return.updated', { returnId: ret.id });
  return ret;
}

export async function rejectReturn(id: string, reason: string) {
  const ret = await prisma.return.findUnique({ where: { id }, include: { order: true } });
  if (!ret) throw AppError.notFound('Return not found');
  if (ret.status !== 'PENDING') throw AppError.conflict('Only pending returns can be rejected');

  await prisma.return.update({ where: { id }, data: { status: 'REJECTED' } });
  emitToBranch(ret.order.branchId, 'return.updated', { returnId: id });
  return getReturn(id);
}

async function restockForReturnItem(
  tx: Tx,
  branchId: string,
  item: { orderItemId: string; quantity: number; orderItem: { productId: string; variantId: string | null } },
  userId: string,
) {
  const product = await tx.product.findUnique({ where: { id: item.orderItem.productId }, select: { trackInventory: true } });
  if (!product?.trackInventory) return;

  const recipeItems = await tx.recipeItem.findMany({
    where: {
      productId: item.orderItem.productId,
      OR: [{ productVariantId: null }, { productVariantId: item.orderItem.variantId }],
    },
  });

  for (const recipe of recipeItems) {
    const quantityToRestock = recipe.quantityRequired.mul(item.quantity);
    const ingredient = await tx.ingredient.findUniqueOrThrow({ where: { id: recipe.ingredientId } });
    const newBalance = ingredient.currentStock.add(quantityToRestock);

    await tx.stockMovement.create({
      data: {
        branchId,
        itemType: 'INGREDIENT',
        ingredientId: ingredient.id,
        type: 'ADJUSTMENT',
        quantity: quantityToRestock,
        direction: 'IN',
        referenceType: 'RETURN_ITEM',
        referenceId: item.orderItemId,
        balanceAfter: newBalance,
        createdByUserId: userId,
      },
    });
    await tx.ingredient.update({ where: { id: ingredient.id }, data: { currentStock: newBalance } });
  }
}

export async function approveReturn(id: string, officerApproval?: { userId: string }) {
  if (!officerApproval) throw AppError.forbidden('Officer approval is required to approve a return', 'OFFICER_APPROVAL_REQUIRED');

  const ret = await prisma.return.findUnique({
    where: { id },
    include: { items: { include: { orderItem: true } }, order: true, invoice: { include: { payments: true } } },
  });
  if (!ret) throw AppError.notFound('Return not found');
  if (ret.status !== 'PENDING') throw AppError.conflict('Only pending returns can be approved');

  const totalRefund = ret.items.reduce((sum, i) => sum.add(i.amount), new Prisma.Decimal(0));

  const successfulPayments = ret.invoice.payments.filter((p) => p.status === 'SUCCESS');
  const primaryPayment = [...successfulPayments].sort((a, b) => b.amount.comparedTo(a.amount))[0];
  if (!primaryPayment) {
    throw AppError.badRequest('No successful payment found on this invoice to refund against', 'NO_PAYMENT_TO_REFUND');
  }

  await prisma.$transaction(async (tx) => {
    for (const item of ret.items) {
      if (item.decision === 'RESTOCK') {
        await restockForReturnItem(tx, ret.order.branchId, item, officerApproval.userId);
      }
    }

    const refund = await tx.refund.create({
      data: { paymentId: primaryPayment.id, amount: totalRefund, reason: ret.reason, approvedByUserId: officerApproval.userId },
    });

    await tx.return.update({
      where: { id },
      data: { status: 'APPROVED', approvedByUserId: officerApproval.userId, refundId: refund.id },
    });

    if (totalRefund.greaterThanOrEqualTo(ret.invoice.grandTotal)) {
      await tx.invoice.update({ where: { id: ret.invoice.id }, data: { status: 'REFUNDED' } });
    }
  });

  if (ret.order.customerId) {
    await notify({
      recipientType: 'CUSTOMER',
      recipientId: ret.order.customerId,
      channel: 'IN_APP',
      title: 'Return approved',
      body: `Your return for order ${ret.order.orderNumber} was approved — a refund of ${totalRefund.toFixed(2)} has been recorded.`,
      relatedType: 'Return',
      relatedId: ret.id,
    });
  }

  await postJournalEntry(ret.order.branchId, 'RETURN', ret.id, `Return refund for order ${ret.order.orderNumber}`, [
    { accountCode: '4100-SALES-RETURNS', debit: totalRefund.toNumber(), credit: 0 },
    { accountCode: REFUND_METHOD_ACCOUNTS[primaryPayment.method] ?? '1000-CASH', debit: 0, credit: totalRefund.toNumber() },
  ]);

  emitToBranch(ret.order.branchId, 'return.updated', { returnId: id });
  return getReturn(id);
}

export async function createExchange(returnId: string, userId: string, input: CreateExchangeInput) {
  const ret = await prisma.return.findUnique({ where: { id: returnId }, include: { order: true, exchange: true } });
  if (!ret) throw AppError.notFound('Return not found');
  if (ret.status !== 'APPROVED') throw AppError.conflict('Return must be approved before creating an exchange');
  if (ret.exchange) throw AppError.conflict('This return already has an exchange linked');

  const replacementOrder = await prisma.order.findUnique({ where: { id: input.replacementOrderId } });
  if (!replacementOrder) throw AppError.notFound('Replacement order not found');

  await prisma.exchange.create({
    data: { returnId, replacementOrderId: input.replacementOrderId, createdByUserId: userId },
  });

  emitToBranch(ret.order.branchId, 'return.updated', { returnId });
  return getReturn(returnId);
}
