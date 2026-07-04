import crypto from 'node:crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { IssueGiftCardInput, ReloadGiftCardInput } from '@pos/shared';

type Client = PrismaClient | Prisma.TransactionClient;

function generateCode(): string {
  return `GC-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function listGiftCards() {
  return prisma.giftCard.findMany({ orderBy: { issuedAt: 'desc' }, include: { issuedToCustomer: true } });
}

export async function getGiftCardByCode(code: string) {
  const giftCard = await prisma.giftCard.findUnique({ where: { code }, include: { issuedToCustomer: true, transactions: true } });
  if (!giftCard) throw AppError.notFound('No gift card with this code', 'GIFT_CARD_NOT_FOUND');
  return giftCard;
}

export async function issueGiftCard(userId: string, input: IssueGiftCardInput) {
  let customerId: string | undefined;
  if (input.customerPhone) {
    const customer = await prisma.customer.findUnique({ where: { phone: input.customerPhone } });
    if (!customer) throw AppError.badRequest('No customer with this phone number', 'CUSTOMER_NOT_FOUND');
    customerId = customer.id;
  }

  return prisma.$transaction(async (tx) => {
    const giftCard = await tx.giftCard.create({
      data: {
        code: generateCode(),
        initialBalance: input.initialBalance,
        currentBalance: input.initialBalance,
        issuedToCustomerId: customerId,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
        issuedByUserId: userId,
      },
    });
    await tx.giftCardTransaction.create({
      data: { giftCardId: giftCard.id, type: 'ISSUE', amount: input.initialBalance, balanceAfter: input.initialBalance },
    });
    return giftCard;
  });
}

export async function reloadGiftCard(id: string, input: ReloadGiftCardInput) {
  const giftCard = await prisma.giftCard.findUnique({ where: { id } });
  if (!giftCard) throw AppError.notFound('Gift card not found');
  if (giftCard.status !== 'ACTIVE') throw AppError.badRequest('Gift card is not active', 'GIFT_CARD_INACTIVE');

  const newBalance = giftCard.currentBalance.add(input.amount);
  return prisma.$transaction(async (tx) => {
    await tx.giftCardTransaction.create({
      data: { giftCardId: id, type: 'RELOAD', amount: input.amount, balanceAfter: newBalance },
    });
    return tx.giftCard.update({ where: { id }, data: { currentBalance: newBalance } });
  });
}

export async function redeemGiftCardForAmount(client: Client, code: string, orderId: string, amount: number) {
  const giftCard = await client.giftCard.findUnique({ where: { code } });
  if (!giftCard) throw AppError.badRequest('No gift card with this code', 'GIFT_CARD_NOT_FOUND');
  if (giftCard.status !== 'ACTIVE') throw AppError.badRequest('Gift card is not active', 'GIFT_CARD_INACTIVE');
  if (giftCard.expiresAt && giftCard.expiresAt < new Date()) throw AppError.badRequest('Gift card has expired', 'GIFT_CARD_EXPIRED');

  const amountDecimal = new Prisma.Decimal(amount);
  if (giftCard.currentBalance.lessThan(amountDecimal)) {
    throw AppError.badRequest(`Gift card only has a balance of ${giftCard.currentBalance}`, 'INSUFFICIENT_GIFT_CARD_BALANCE');
  }

  const newBalance = giftCard.currentBalance.sub(amountDecimal);
  await client.giftCardTransaction.create({
    data: { giftCardId: giftCard.id, type: 'REDEEM', amount: amountDecimal.negated(), orderId, balanceAfter: newBalance },
  });
  await client.giftCard.update({ where: { id: giftCard.id }, data: { currentBalance: newBalance } });

  return giftCard.id;
}
