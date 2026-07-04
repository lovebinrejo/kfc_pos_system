import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateLoyaltyTierInput } from '@pos/shared';

type Client = PrismaClient | Prisma.TransactionClient;

/** 1 point earned per currency unit spent, scaled by the customer's tier earn multiplier. */
const POINTS_PER_CURRENCY_UNIT = 1;
/** 1 point redeems for 0.01 currency units (100 points = 1 unit). */
export const POINT_REDEMPTION_VALUE = 0.01;

export function listTiers() {
  return prisma.loyaltyTier.findMany({ orderBy: { minPoints: 'asc' } });
}

export async function createTier(input: CreateLoyaltyTierInput) {
  const existing = await prisma.loyaltyTier.findUnique({ where: { name: input.name } });
  if (existing) throw AppError.conflict('A loyalty tier with this name already exists');
  return prisma.loyaltyTier.create({ data: input });
}

async function syncTier(client: Client, customerId: string) {
  const customer = await client.customer.findUniqueOrThrow({ where: { id: customerId } });
  const eligibleTier = await client.loyaltyTier.findFirst({
    where: { minPoints: { lte: customer.loyaltyPoints } },
    orderBy: { minPoints: 'desc' },
  });
  if (eligibleTier && eligibleTier.id !== customer.tierId) {
    await client.customer.update({ where: { id: customerId }, data: { tierId: eligibleTier.id } });
  }
}

export async function awardPoints(client: Client, customerId: string, orderId: string, grandTotal: Prisma.Decimal) {
  const customer = await client.customer.findUniqueOrThrow({ where: { id: customerId }, include: { tier: true } });
  const multiplier = customer.tier?.earnMultiplier ?? new Prisma.Decimal(1);
  const points = Math.floor(grandTotal.mul(POINTS_PER_CURRENCY_UNIT).mul(multiplier).toNumber());
  if (points <= 0) return;

  const balanceAfter = customer.loyaltyPoints + points;
  await client.loyaltyLedger.create({
    data: { customerId, orderId, type: 'EARN', points, balanceAfter },
  });
  await client.customer.update({ where: { id: customerId }, data: { loyaltyPoints: balanceAfter } });
  await syncTier(client, customerId);
}

/** Redeems `amount` (currency) worth of loyalty points for a LOYALTY_POINTS payment. Throws if the customer lacks the balance. */
export async function redeemPointsForAmount(client: Client, customerId: string, orderId: string, amount: number) {
  const pointsNeeded = Math.ceil(amount / POINT_REDEMPTION_VALUE);
  const customer = await client.customer.findUniqueOrThrow({ where: { id: customerId } });

  if (customer.loyaltyPoints < pointsNeeded) {
    throw AppError.badRequest(`Customer only has ${customer.loyaltyPoints} points, needs ${pointsNeeded}`, 'INSUFFICIENT_POINTS');
  }

  const balanceAfter = customer.loyaltyPoints - pointsNeeded;
  await client.loyaltyLedger.create({
    data: { customerId, orderId, type: 'REDEEM', points: -pointsNeeded, balanceAfter },
  });
  await client.customer.update({ where: { id: customerId }, data: { loyaltyPoints: balanceAfter } });
}
