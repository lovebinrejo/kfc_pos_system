import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { postJournalEntry } from '../accounting/accounting.service';
import type { CreatePurchaseOrderInput } from '@pos/shared';

const purchaseOrderInclude = {
  supplier: true,
  createdBy: { select: { id: true, name: true } },
  items: { include: { ingredient: true } },
} satisfies Prisma.PurchaseOrderInclude;

export function listPurchaseOrders(branchId: string) {
  return prisma.purchaseOrder.findMany({ where: { branchId }, include: purchaseOrderInclude, orderBy: { createdAt: 'desc' } });
}

export async function getPurchaseOrder(id: string) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: purchaseOrderInclude });
  if (!po) throw AppError.notFound('Purchase order not found');
  return po;
}

export function createPurchaseOrder(branchId: string, userId: string, input: CreatePurchaseOrderInput) {
  return prisma.purchaseOrder.create({
    data: {
      branchId,
      supplierId: input.supplierId,
      createdByUserId: userId,
      items: { create: input.items },
    },
    include: purchaseOrderInclude,
  });
}

export async function markOrdered(id: string) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!po) throw AppError.notFound('Purchase order not found');
  if (po.status !== 'DRAFT') throw AppError.badRequest('Only a draft purchase order can be marked ordered', 'INVALID_STATUS');
  return prisma.purchaseOrder.update({ where: { id }, data: { status: 'ORDERED' }, include: purchaseOrderInclude });
}

export async function receivePurchaseOrder(id: string, userId: string) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: { include: { ingredient: true } } } });
  if (!po) throw AppError.notFound('Purchase order not found');
  if (po.status === 'RECEIVED') throw AppError.badRequest('Purchase order already received', 'ALREADY_RECEIVED');

  await prisma.$transaction(async (tx) => {
    for (const item of po.items) {
      const newBalance = item.ingredient.currentStock.add(item.quantity);
      await tx.stockMovement.create({
        data: {
          branchId: po.branchId,
          itemType: 'INGREDIENT',
          ingredientId: item.ingredientId,
          type: 'PURCHASE_IN',
          quantity: item.quantity,
          direction: 'IN',
          referenceType: 'PURCHASE_ORDER',
          referenceId: po.id,
          balanceAfter: newBalance,
          createdByUserId: userId,
        },
      });
      await tx.ingredient.update({
        where: { id: item.ingredientId },
        data: { currentStock: newBalance, unitCost: item.unitCost },
      });
    }
    await tx.purchaseOrder.update({ where: { id }, data: { status: 'RECEIVED', receivedAt: new Date() } });
  });

  const totalCost = po.items.reduce((sum, item) => sum.add(item.quantity.mul(item.unitCost)), new Prisma.Decimal(0));
  await postJournalEntry(po.branchId, 'PURCHASE_ORDER', po.id, `Purchase order received from supplier`, [
    { accountCode: '1200-INVENTORY', debit: totalCost.toNumber(), credit: 0 },
    { accountCode: '2000-ACCOUNTS-PAYABLE', debit: 0, credit: totalCost.toNumber() },
  ]);

  return getPurchaseOrder(id);
}
