import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { Permission } from '@pos/shared';
import type { CreateBranchInput, UpdateBranchInput } from '@pos/shared';

export function listBranches(includeInactive: boolean) {
  return prisma.branch.findMany({ where: includeInactive ? {} : { isActive: true }, orderBy: { name: 'asc' } });
}

export async function listAccessibleBranches(staff: { sub: string; branchId: string; permissions: string[] }) {
  if (staff.permissions.includes(Permission.BRANCH_MANAGE)) {
    return prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  }

  const access = await prisma.userBranchAccess.findMany({ where: { userId: staff.sub }, select: { branchId: true } });
  const branchIds = new Set([staff.branchId, ...access.map((a) => a.branchId)]);

  return prisma.branch.findMany({ where: { id: { in: [...branchIds] }, isActive: true }, orderBy: { name: 'asc' } });
}

export async function createBranch(input: CreateBranchInput) {
  const existing = await prisma.branch.findUnique({ where: { code: input.code } });
  if (existing) throw AppError.conflict('A branch with this code already exists');

  return prisma.branch.create({
    data: {
      name: input.name,
      code: input.code,
      address: input.address,
      timezone: input.timezone,
      currency: input.currency,
    },
  });
}

export async function updateBranch(id: string, input: UpdateBranchInput) {
  const branch = await prisma.branch.findUnique({ where: { id } });
  if (!branch) throw AppError.notFound('Branch not found');

  return prisma.branch.update({
    where: { id },
    data: {
      name: input.name,
      address: input.address,
      timezone: input.timezone,
      currency: input.currency,
      isActive: input.isActive,
    },
  });
}

export async function canAccessBranch(staff: { sub: string; branchId: string; permissions: string[] }, branchId: string): Promise<boolean> {
  if (branchId === staff.branchId) return true;
  if (staff.permissions.includes(Permission.BRANCH_MANAGE)) {
    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    return !!branch?.isActive;
  }
  const access = await prisma.userBranchAccess.findUnique({
    where: { userId_branchId: { userId: staff.sub, branchId } },
    include: { branch: true },
  });
  return !!access?.branch.isActive;
}

export async function getBranchSummary() {
  const branches = await prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const summaries = await Promise.all(
    branches.map(async (branch) => {
      const [orderCount, revenue] = await Promise.all([
        prisma.order.count({ where: { branchId: branch.id, createdAt: { gte: startOfDay } } }),
        prisma.invoice.aggregate({
          where: { order: { branchId: branch.id }, issuedAt: { gte: startOfDay }, status: { not: 'CANCELLED' } },
          _sum: { grandTotal: true },
        }),
      ]);
      return {
        branchId: branch.id,
        branchName: branch.name,
        ordersToday: orderCount,
        revenueToday: revenue._sum.grandTotal?.toNumber() ?? 0,
      };
    }),
  );

  return summaries;
}
