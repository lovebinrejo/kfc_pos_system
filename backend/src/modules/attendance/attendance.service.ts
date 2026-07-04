import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';

const userSelect = { id: true, name: true, employeeCode: true } as const;

export async function clockIn(userId: string, branchId: string) {
  const open = await prisma.attendance.findFirst({ where: { userId, clockOutAt: null } });
  if (open) throw AppError.conflict('Already clocked in', 'ALREADY_CLOCKED_IN');

  return prisma.attendance.create({
    data: { userId, branchId, source: 'WEB' },
    include: { user: { select: userSelect } },
  });
}

export async function clockOut(userId: string) {
  const open = await prisma.attendance.findFirst({ where: { userId, clockOutAt: null }, orderBy: { clockInAt: 'desc' } });
  if (!open) throw AppError.badRequest('Not currently clocked in', 'NOT_CLOCKED_IN');

  return prisma.attendance.update({
    where: { id: open.id },
    data: { clockOutAt: new Date() },
    include: { user: { select: userSelect } },
  });
}

export async function getMyAttendance(userId: string) {
  const records = await prisma.attendance.findMany({
    where: { userId },
    orderBy: { clockInAt: 'desc' },
    take: 30,
  });
  return { isClockedIn: records.some((r) => r.clockOutAt === null), records };
}

export function listAttendance(branchId: string, filters: { userId?: string; from?: string; to?: string }) {
  return prisma.attendance.findMany({
    where: {
      branchId,
      userId: filters.userId,
      clockInAt: {
        gte: filters.from ? new Date(filters.from) : undefined,
        lte: filters.to ? new Date(filters.to) : undefined,
      },
    },
    include: { user: { select: userSelect } },
    orderBy: { clockInAt: 'desc' },
    take: 200,
  });
}
