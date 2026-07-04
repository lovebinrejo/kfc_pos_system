import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

interface FiredItem {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
}

/**
 * Deducts ingredient stock for tracked-inventory products when their KOT fires.
 * Runs inside the caller's transaction; returns touched ingredient ids so the
 * caller can fire low-stock notifications once the transaction has committed.
 * Deliberately does not block on insufficient stock — a kitchen running short
 * mid-shift still needs to serve; reconciliation happens via a manual adjustment
 * or the next stock audit, not by refusing to fire the ticket.
 */
export async function deductStockForFiredItems(
  tx: Tx,
  branchId: string,
  items: FiredItem[],
  userId: string,
): Promise<string[]> {
  const productIds = [...new Set(items.map((i) => i.productId))];
  const products = await tx.product.findMany({ where: { id: { in: productIds } }, select: { id: true, trackInventory: true } });
  const trackedProductIds = new Set(products.filter((p) => p.trackInventory).map((p) => p.id));

  const trackedItems = items.filter((i) => trackedProductIds.has(i.productId));
  if (trackedItems.length === 0) return [];

  const recipeItems = await tx.recipeItem.findMany({
    where: { productId: { in: [...new Set(trackedItems.map((i) => i.productId))] } },
  });

  const touchedIngredientIds = new Set<string>();

  for (const item of trackedItems) {
    const applicableRecipeItems = recipeItems.filter(
      (r) => r.productId === item.productId && (r.productVariantId === null || r.productVariantId === item.variantId),
    );

    for (const recipe of applicableRecipeItems) {
      const quantityUsed = recipe.quantityRequired.mul(item.quantity);
      const ingredient = await tx.ingredient.findUniqueOrThrow({ where: { id: recipe.ingredientId } });
      const newBalance = ingredient.currentStock.sub(quantityUsed);

      await tx.stockMovement.create({
        data: {
          branchId,
          itemType: 'INGREDIENT',
          ingredientId: ingredient.id,
          type: 'SALE_DEDUCTION',
          quantity: quantityUsed,
          direction: 'OUT',
          referenceType: 'ORDER_ITEM',
          referenceId: item.id,
          balanceAfter: newBalance,
          createdByUserId: userId,
        },
      });
      await tx.ingredient.update({ where: { id: ingredient.id }, data: { currentStock: newBalance } });
      touchedIngredientIds.add(ingredient.id);
    }
  }

  return [...touchedIngredientIds];
}
