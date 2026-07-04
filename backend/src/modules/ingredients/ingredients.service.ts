import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { notifyLowStock } from './lowStock.helper';
import type { AdjustStockInput, CreateIngredientInput, SetRecipeInput, UpdateIngredientInput } from '@pos/shared';

export function listIngredients(branchId: string) {
  return prisma.ingredient.findMany({ where: { branchId }, orderBy: { name: 'asc' } });
}

export function listLowStock(branchId: string) {
  return prisma.$queryRaw`
    SELECT * FROM "Ingredient"
    WHERE "branchId" = ${branchId} AND "isActive" = true AND "currentStock" <= "reorderLevel"
    ORDER BY "name" ASC
  `;
}

export function createIngredient(branchId: string, input: CreateIngredientInput) {
  return prisma.ingredient.create({
    data: { branchId, name: input.name, unit: input.unit, reorderLevel: input.reorderLevel, unitCost: input.unitCost },
  });
}

export async function updateIngredient(id: string, input: UpdateIngredientInput) {
  const ingredient = await prisma.ingredient.findUnique({ where: { id } });
  if (!ingredient) throw AppError.notFound('Ingredient not found');
  return prisma.ingredient.update({ where: { id }, data: input });
}

export async function adjustStock(id: string, userId: string, input: AdjustStockInput) {
  const ingredient = await prisma.ingredient.findUnique({ where: { id } });
  if (!ingredient) throw AppError.notFound('Ingredient not found');

  const delta = new Prisma.Decimal(input.quantityDelta);
  const newBalance = ingredient.currentStock.add(delta);
  if (newBalance.lessThan(0)) throw AppError.badRequest('Adjustment would make stock negative', 'NEGATIVE_STOCK');

  const [, updated] = await prisma.$transaction([
    prisma.stockMovement.create({
      data: {
        branchId: ingredient.branchId,
        itemType: 'INGREDIENT',
        ingredientId: id,
        type: 'ADJUSTMENT',
        quantity: delta.abs(),
        direction: delta.isNegative() ? 'OUT' : 'IN',
        referenceType: 'MANUAL_ADJUSTMENT',
        balanceAfter: newBalance,
        createdByUserId: userId,
      },
    }),
    prisma.ingredient.update({ where: { id }, data: { currentStock: newBalance } }),
  ]);

  await notifyLowStock(updated);
  return updated;
}

export async function getRecipe(productId: string) {
  return prisma.recipeItem.findMany({ where: { productId }, include: { ingredient: true, productVariant: true } });
}

export async function setRecipe(productId: string, input: SetRecipeInput) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw AppError.notFound('Product not found');

  return prisma.$transaction(async (tx) => {
    await tx.recipeItem.deleteMany({ where: { productId } });
    if (input.items.length > 0) {
      await tx.recipeItem.createMany({
        data: input.items.map((item) => ({
          productId,
          ingredientId: item.ingredientId,
          quantityRequired: item.quantityRequired,
          unit: item.unit,
          productVariantId: item.productVariantId,
        })),
      });
    }
    return tx.recipeItem.findMany({ where: { productId }, include: { ingredient: true, productVariant: true } });
  });
}
