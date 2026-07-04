import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { isCustomerInSegment } from '../segments/segments.service';
import type { UpdateCustomerProfileInput } from '@pos/shared';

export async function getMenu() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      products: {
        where: { isActive: true, isAvailable: true },
        include: { variants: true, modifierGroups: { include: { modifierGroup: { include: { options: true } } } } },
      },
    },
  });
}

const profileSelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  dob: true,
  gender: true,
  loyaltyPoints: true,
  referralCode: true,
  smsMarketingOptIn: true,
  whatsappMarketingOptIn: true,
  emailOptIn: true,
  createdAt: true,
  tier: true,
} as const;

export async function getProfile(customerId: string) {
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, select: profileSelect });
  if (!customer) throw AppError.notFound('Customer not found');
  return customer;
}

export async function updateProfile(customerId: string, input: UpdateCustomerProfileInput) {
  return prisma.customer.update({
    where: { id: customerId },
    data: { ...input, dob: input.dob ? new Date(input.dob) : undefined },
    select: profileSelect,
  });
}

export function getOrderHistory(customerId: string) {
  return prisma.order.findMany({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    include: {
      items: { where: { isVoided: false }, include: { product: true, variant: true } },
      invoices: { select: { invoiceNumber: true, grandTotal: true, status: true } },
    },
    take: 50,
  });
}

export async function getLoyaltySummary(customerId: string) {
  const customer = await prisma.customer.findUnique({ where: { id: customerId }, include: { tier: true } });
  if (!customer) throw AppError.notFound('Customer not found');

  const nextTier = await prisma.loyaltyTier.findFirst({
    where: { minPoints: { gt: customer.loyaltyPoints } },
    orderBy: { minPoints: 'asc' },
  });

  const ledger = await prisma.loyaltyLedger.findMany({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return { points: customer.loyaltyPoints, tier: customer.tier, nextTier, ledger };
}

export async function getEligibleOffers(customerId: string) {
  const now = new Date();
  const discounts = await prisma.discount.findMany({
    where: {
      isActive: true,
      OR: [{ startDate: null }, { startDate: { lte: now } }],
      AND: [{ OR: [{ endDate: null }, { endDate: { gte: now } }] }],
    },
    include: { targetProduct: true, targetCategory: true },
  });

  const eligible = [];
  for (const discount of discounts) {
    if (discount.segmentId && !(await isCustomerInSegment(customerId, discount.segmentId))) continue;
    if (discount.usageLimitPerCustomer) {
      const uses = await prisma.orderDiscount.count({
        where: { discountId: discount.id, order: { customerId, status: { notIn: ['CANCELLED', 'VOIDED'] } } },
      });
      if (uses >= discount.usageLimitPerCustomer) continue;
    }
    eligible.push(discount);
  }
  return eligible;
}
