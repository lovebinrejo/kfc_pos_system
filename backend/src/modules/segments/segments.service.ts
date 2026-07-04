import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateSegmentInput, SegmentCriteria, UpdateSegmentInput } from '@pos/shared';

export function listSegments() {
  return prisma.segment.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { campaigns: true, discounts: true } } },
  });
}

export async function getSegment(id: string) {
  const segment = await prisma.segment.findUnique({ where: { id } });
  if (!segment) throw AppError.notFound('Segment not found');
  return segment;
}

export function createSegment(input: CreateSegmentInput, userId: string) {
  return prisma.segment.create({
    data: { name: input.name, criteriaJson: input.criteria as Prisma.InputJsonValue, createdByUserId: userId },
  });
}

export async function updateSegment(id: string, input: UpdateSegmentInput) {
  await getSegment(id);
  return prisma.segment.update({
    where: { id },
    data: {
      name: input.name,
      criteriaJson: input.criteria ? (input.criteria as Prisma.InputJsonValue) : undefined,
    },
  });
}

export async function deleteSegment(id: string) {
  await getSegment(id);
  const inUse = await prisma.campaign.count({ where: { segmentId: id } });
  if (inUse > 0) throw AppError.conflict('Segment is linked to one or more campaigns and cannot be deleted');
  await prisma.discount.updateMany({ where: { segmentId: id }, data: { segmentId: null } });
  await prisma.segment.delete({ where: { id } });
}

/** Evaluates segment membership at query-time (not materialized) against the given criteria. */
export async function resolveSegmentCustomerIds(criteria: SegmentCriteria): Promise<string[]> {
  const where: Prisma.CustomerWhereInput = {};
  if (criteria.tierId) where.tierId = criteria.tierId;
  if (criteria.minLoyaltyPoints !== undefined) where.loyaltyPoints = { gte: criteria.minLoyaltyPoints };
  if (criteria.optInChannel === 'sms') where.smsMarketingOptIn = true;
  if (criteria.optInChannel === 'whatsapp') where.whatsappMarketingOptIn = true;
  if (criteria.optInChannel === 'email') where.emailOptIn = true;

  let candidateIds: string[] | null = null;

  if (criteria.minOrderCount !== undefined) {
    const grouped = await prisma.order.groupBy({
      by: ['customerId'],
      where: { customerId: { not: null }, status: { notIn: ['CANCELLED', 'VOIDED'] } },
      _count: { _all: true },
    });
    candidateIds = grouped
      .filter((g) => g._count._all >= criteria.minOrderCount!)
      .map((g) => g.customerId)
      .filter((id): id is string => Boolean(id));
  }

  if (criteria.inactiveSinceDays !== undefined) {
    const cutoff = new Date(Date.now() - criteria.inactiveSinceDays * 24 * 60 * 60 * 1000);
    const recentOrders = await prisma.order.findMany({
      where: { customerId: { not: null }, createdAt: { gte: cutoff } },
      select: { customerId: true },
      distinct: ['customerId'],
    });
    const activeIds = new Set(recentOrders.map((o) => o.customerId).filter((id): id is string => Boolean(id)));
    const allCustomers = await prisma.customer.findMany({ select: { id: true } });
    const inactiveIds = allCustomers.map((c) => c.id).filter((id) => !activeIds.has(id));
    candidateIds = candidateIds ? candidateIds.filter((id) => inactiveIds.includes(id)) : inactiveIds;
  }

  if (candidateIds !== null) where.id = { in: candidateIds };

  const customers = await prisma.customer.findMany({ where, select: { id: true } });
  return customers.map((c) => c.id);
}

export async function isCustomerInSegment(customerId: string, segmentId: string): Promise<boolean> {
  const segment = await prisma.segment.findUnique({ where: { id: segmentId } });
  if (!segment) return false;
  const memberIds = await resolveSegmentCustomerIds(segment.criteriaJson as SegmentCriteria);
  return memberIds.includes(customerId);
}
