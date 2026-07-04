import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { notifyLowStock } from '../ingredients/lowStock.helper';
import type { CreateStockTransferInput } from '@pos/shared';

const transferInclude = {
  fromBranch: true,
  toBranch: true,
  createdBy: { select: { id: true, name: true } },
  items: { include: { ingredient: true } },
} satisfies Prisma.StockTransferInclude;

export function listTransfers(branchId: string) {
  return prisma.stockTransfer.findMany({
    where: { OR: [{ fromBranchId: branchId }, { toBranchId: branchId }] },
    include: transferInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getTransfer(id: string) {
  const transfer = await prisma.stockTransfer.findUnique({ where: { id }, include: transferInclude });
  if (!transfer) throw AppError.notFound('Stock transfer not found');
  return transfer;
}

export async function createTransfer(fromBranchId: string, userId: string, input: CreateStockTransferInput) {
  if (input.toBranchId === fromBranchId) throw AppError.badRequest('Cannot transfer stock to the same branch', 'SAME_BRANCH');

  const toBranch = await prisma.branch.findUnique({ where: { id: input.toBranchId } });
  if (!toBranch) throw AppError.badRequest('Destination branch not found', 'BRANCH_NOT_FOUND');

  return prisma.stockTransfer.create({
    data: {
      fromBranchId,
      toBranchId: input.toBranchId,
      createdByUserId: userId,
      items: { create: input.items },
    },
    include: transferInclude,
  });
}

export async function dispatchTransfer(id: string, userId: string) {
  const transfer = await prisma.stockTransfer.findUnique({ where: { id }, include: { items: { include: { ingredient: true } } } });
  if (!transfer) throw AppError.notFound('Stock transfer not found');
  if (transfer.status !== 'DRAFT') throw AppError.badRequest('Only a draft transfer can be dispatched', 'INVALID_STATUS');

  for (const item of transfer.items) {
    if (item.ingredient.currentStock.lessThan(item.quantity)) {
      throw AppError.badRequest(`Not enough stock of ${item.ingredient.name} to dispatch`, 'INSUFFICIENT_STOCK');
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const item of transfer.items) {
      const newBalance = item.ingredient.currentStock.sub(item.quantity);
      await tx.stockMovement.create({
        data: {
          branchId: transfer.fromBranchId,
          itemType: 'INGREDIENT',
          ingredientId: item.ingredientId,
          type: 'TRANSFER',
          quantity: item.quantity,
          direction: 'OUT',
          referenceType: 'STOCK_TRANSFER',
          referenceId: transfer.id,
          balanceAfter: newBalance,
          createdByUserId: userId,
        },
      });
      await tx.ingredient.update({ where: { id: item.ingredientId }, data: { currentStock: newBalance } });
    }
    await tx.stockTransfer.update({ where: { id }, data: { status: 'IN_TRANSIT' } });
  });

  for (const item of transfer.items) {
    await notifyLowStock(await prisma.ingredient.findUniqueOrThrow({ where: { id: item.ingredientId } }));
  }

  return getTransfer(id);
}

export async function receiveTransfer(id: string, userId: string) {
  const transfer = await prisma.stockTransfer.findUnique({ where: { id }, include: { items: { include: { ingredient: true } } } });
  if (!transfer) throw AppError.notFound('Stock transfer not found');
  if (transfer.status !== 'IN_TRANSIT') throw AppError.badRequest('Only an in-transit transfer can be received', 'INVALID_STATUS');

  await prisma.$transaction(async (tx) => {
    for (const item of transfer.items) {
      let destination = await tx.ingredient.findFirst({
        where: { branchId: transfer.toBranchId, name: item.ingredient.name },
      });
      if (!destination) {
        destination = await tx.ingredient.create({
          data: {
            branchId: transfer.toBranchId,
            name: item.ingredient.name,
            unit: item.ingredient.unit,
            reorderLevel: item.ingredient.reorderLevel,
            unitCost: item.ingredient.unitCost,
          },
        });
      }

      const newBalance = destination.currentStock.add(item.quantity);
      await tx.stockMovement.create({
        data: {
          branchId: transfer.toBranchId,
          itemType: 'INGREDIENT',
          ingredientId: destination.id,
          type: 'TRANSFER',
          quantity: item.quantity,
          direction: 'IN',
          referenceType: 'STOCK_TRANSFER',
          referenceId: transfer.id,
          balanceAfter: newBalance,
          createdByUserId: userId,
        },
      });
      await tx.ingredient.update({ where: { id: destination.id }, data: { currentStock: newBalance } });
    }
    await tx.stockTransfer.update({ where: { id }, data: { status: 'RECEIVED', receivedAt: new Date() } });
  });

  return getTransfer(id);
}
