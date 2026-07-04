import crypto from 'node:crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { OrderItemInput } from '@pos/shared';

type Tx = PrismaClient | Prisma.TransactionClient;

export function generateOrderNumber(): string {
  return `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(1000, 9999)}`;
}

export interface PreparedOrderItem {
  productId: string;
  variantId?: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
  specialInstructions?: string;
  modifierOptionIds: string[];
  modifiers: { modifierOptionId: string; priceDelta: Prisma.Decimal }[];
}

/** Fetches products/variants/modifier options in bulk and snapshots prices for each requested line. */
export async function prepareOrderItems(items: OrderItemInput[]): Promise<PreparedOrderItem[]> {
  const productIds = [...new Set(items.map((i) => i.productId))];
  const variantIds = [...new Set(items.flatMap((i) => (i.variantId ? [i.variantId] : [])))];
  const modifierOptionIds = [...new Set(items.flatMap((i) => i.modifierOptionIds))];

  const [products, variants, modifierOptions] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: productIds } } }),
    variantIds.length ? prisma.productVariant.findMany({ where: { id: { in: variantIds } } }) : Promise.resolve([]),
    modifierOptionIds.length
      ? prisma.modifierOption.findMany({ where: { id: { in: modifierOptionIds } } })
      : Promise.resolve([]),
  ]);

  const productById = new Map(products.map((p) => [p.id, p]));
  const variantById = new Map(variants.map((v) => [v.id, v]));
  const optionById = new Map(modifierOptions.map((o) => [o.id, o]));

  return items.map((item) => {
    const product = productById.get(item.productId);
    if (!product) throw AppError.badRequest(`Product ${item.productId} not found`, 'PRODUCT_NOT_FOUND');
    if (!product.isActive || !product.isAvailable) {
      throw AppError.badRequest(`Product "${product.name}" is not available`, 'PRODUCT_UNAVAILABLE');
    }

    let variant;
    if (item.variantId) {
      variant = variantById.get(item.variantId);
      if (!variant || variant.productId !== product.id) {
        throw AppError.badRequest(`Invalid variant for product "${product.name}"`, 'VARIANT_INVALID');
      }
    }

    const modifiers = item.modifierOptionIds.map((id) => {
      const option = optionById.get(id);
      if (!option) throw AppError.badRequest(`Modifier option ${id} not found`, 'MODIFIER_OPTION_NOT_FOUND');
      return { modifierOptionId: id, priceDelta: option.priceDelta };
    });

    const unitPrice = modifiers
      .reduce((sum, m) => sum.add(m.priceDelta), product.basePrice.add(variant?.priceDelta ?? 0))
      .toDecimalPlaces(2);
    const lineTotal = unitPrice.mul(item.quantity);

    return {
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPrice,
      lineTotal,
      specialInstructions: item.specialInstructions,
      modifierOptionIds: item.modifierOptionIds,
      modifiers,
    };
  });
}

/** Recomputes and persists Order.subtotal/taxTotal/discountTotal/grandTotal from its current non-voided items. */
export async function recalculateOrderTotals(tx: Tx, orderId: string) {
  const items = await tx.orderItem.findMany({
    where: { orderId, isVoided: false },
    include: { product: { include: { taxGroup: { include: { components: true } } } } },
  });

  const subtotal = items.reduce((sum, item) => sum.add(item.lineTotal), new Prisma.Decimal(0));
  const taxTotal = items.reduce((sum, item) => {
    const components = item.product.taxGroup?.components ?? [];
    const itemTax = components.reduce((s, c) => s.add(item.lineTotal.mul(c.ratePercent).div(100)), new Prisma.Decimal(0));
    return sum.add(itemTax);
  }, new Prisma.Decimal(0));

  const discountAgg = await tx.orderDiscount.aggregate({ where: { orderId }, _sum: { amount: true } });
  const discountTotal = discountAgg._sum.amount ?? new Prisma.Decimal(0);

  const grandTotal = subtotal.sub(discountTotal).add(taxTotal);

  return tx.order.update({
    where: { id: orderId },
    data: {
      subtotal,
      taxTotal: taxTotal.toDecimalPlaces(2),
      discountTotal,
      grandTotal: grandTotal.toDecimalPlaces(2),
    },
  });
}
