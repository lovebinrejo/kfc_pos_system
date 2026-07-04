import { prisma } from '../../common/prisma';
import { notify } from '../notifications/notifications.service';
import type { Ingredient } from '@prisma/client';

/** Notifies the branch's admin/manager in-app when an ingredient drops to or below its reorder level. */
export async function notifyLowStock(ingredient: Ingredient) {
  if (ingredient.currentStock.greaterThan(ingredient.reorderLevel)) return;

  const manager = await prisma.user.findFirst({
    where: { branchId: ingredient.branchId, isActive: true, role: { name: { in: ['ADMIN', 'MANAGER'] } } },
    orderBy: { role: { name: 'asc' } },
  });
  if (!manager) return;

  await notify({
    recipientType: 'STAFF',
    recipientId: manager.id,
    channel: 'IN_APP',
    title: `Low stock: ${ingredient.name}`,
    body: `${ingredient.name} is at ${ingredient.currentStock} ${ingredient.unit}, at or below the reorder level of ${ingredient.reorderLevel} ${ingredient.unit}.`,
    relatedType: 'Ingredient',
    relatedId: ingredient.id,
  });
}
