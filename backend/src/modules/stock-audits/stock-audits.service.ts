import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { notifyLowStock } from '../ingredients/lowStock.helper';
import { postJournalEntry } from '../accounting/accounting.service';
import type { SubmitStockAuditCountsInput } from '@pos/shared';

const auditInclude = {
  items: { include: { ingredient: true } },
  startedBy: { select: { id: true, name: true } },
} satisfies Prisma.StockAuditInclude;

export function listAudits(branchId: string) {
  return prisma.stockAudit.findMany({ where: { branchId }, include: auditInclude, orderBy: { startedAt: 'desc' } });
}

export async function getAudit(id: string) {
  const audit = await prisma.stockAudit.findUnique({ where: { id }, include: auditInclude });
  if (!audit) throw AppError.notFound('Stock audit not found');
  return audit;
}

export async function startAudit(branchId: string, userId: string) {
  const existingOpen = await prisma.stockAudit.findFirst({ where: { branchId, status: 'IN_PROGRESS' } });
  if (existingOpen) throw AppError.conflict('There is already an in-progress stock audit for this branch');

  const ingredients = await prisma.ingredient.findMany({ where: { branchId, isActive: true } });

  return prisma.stockAudit.create({
    data: {
      branchId,
      startedByUserId: userId,
      items: {
        create: ingredients.map((ing) => ({ ingredientId: ing.id, systemQuantity: ing.currentStock })),
      },
    },
    include: auditInclude,
  });
}

export async function submitCounts(auditId: string, input: SubmitStockAuditCountsInput) {
  const audit = await prisma.stockAudit.findUnique({ where: { id: auditId }, include: { items: true } });
  if (!audit) throw AppError.notFound('Stock audit not found');
  if (audit.status !== 'IN_PROGRESS') throw AppError.badRequest('Audit is not in progress', 'AUDIT_NOT_IN_PROGRESS');

  const systemQuantityByIngredient = new Map(audit.items.map((i) => [i.ingredientId, i.systemQuantity]));

  await prisma.$transaction(
    input.items.map((item) => {
      const systemQuantity = systemQuantityByIngredient.get(item.ingredientId) ?? new Prisma.Decimal(0);
      const counted = new Prisma.Decimal(item.countedQuantity);
      return prisma.stockAuditItem.updateMany({
        where: { stockAuditId: auditId, ingredientId: item.ingredientId },
        data: { countedQuantity: counted, varianceQuantity: counted.sub(systemQuantity) },
      });
    }),
  );

  return getAudit(auditId);
}

export async function completeAudit(auditId: string, userId: string) {
  const audit = await prisma.stockAudit.findUnique({ where: { id: auditId }, include: { items: { include: { ingredient: true } } } });
  if (!audit) throw AppError.notFound('Stock audit not found');
  if (audit.status !== 'IN_PROGRESS') throw AppError.badRequest('Audit is not in progress', 'AUDIT_NOT_IN_PROGRESS');

  const updatedIngredientIds: string[] = [];

  await prisma.$transaction(async (tx) => {
    for (const item of audit.items) {
      if (item.countedQuantity === null || item.varianceQuantity === null || item.varianceQuantity.isZero()) continue;

      await tx.stockMovement.create({
        data: {
          branchId: audit.branchId,
          itemType: 'INGREDIENT',
          ingredientId: item.ingredientId,
          type: 'ADJUSTMENT',
          quantity: item.varianceQuantity.abs(),
          direction: item.varianceQuantity.isNegative() ? 'OUT' : 'IN',
          referenceType: 'STOCK_AUDIT',
          referenceId: audit.id,
          balanceAfter: item.countedQuantity,
          createdByUserId: userId,
        },
      });
      await tx.ingredient.update({ where: { id: item.ingredientId }, data: { currentStock: item.countedQuantity } });
      updatedIngredientIds.push(item.ingredientId);
    }

    await tx.stockAudit.update({ where: { id: auditId }, data: { status: 'COMPLETED', completedAt: new Date() } });
  });

  for (const ingredientId of updatedIngredientIds) {
    const ingredient = await prisma.ingredient.findUniqueOrThrow({ where: { id: ingredientId } });
    await notifyLowStock(ingredient);
  }

  const netVarianceValue = audit.items.reduce((sum, item) => {
    if (item.varianceQuantity === null) return sum;
    return sum.add(item.varianceQuantity.mul(item.ingredient.unitCost));
  }, new Prisma.Decimal(0));

  if (!netVarianceValue.isZero()) {
    const magnitude = netVarianceValue.abs().toNumber();
    const lines =
      netVarianceValue.greaterThan(0)
        ? [
            { accountCode: '1200-INVENTORY', debit: magnitude, credit: 0 },
            { accountCode: '5900-INVENTORY-ADJUSTMENT', debit: 0, credit: magnitude },
          ]
        : [
            { accountCode: '5900-INVENTORY-ADJUSTMENT', debit: magnitude, credit: 0 },
            { accountCode: '1200-INVENTORY', debit: 0, credit: magnitude },
          ];
    await postJournalEntry(audit.branchId, 'STOCK_AUDIT', audit.id, 'Stock audit variance adjustment', lines);
  }

  return getAudit(auditId);
}
