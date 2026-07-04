import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateDiningZoneInput, CreateTableInput, UpdateTableStatusInput } from '@pos/shared';

export function listZones(branchId: string) {
  return prisma.diningZone.findMany({ where: { branchId }, orderBy: { name: 'asc' } });
}

export function createZone(branchId: string, input: CreateDiningZoneInput) {
  return prisma.diningZone.create({ data: { branchId, name: input.name } });
}

export function listTables(branchId: string) {
  return prisma.restaurantTable.findMany({
    where: { branchId },
    include: { zone: true },
    orderBy: { code: 'asc' },
  });
}

export async function createTable(branchId: string, input: CreateTableInput) {
  const existing = await prisma.restaurantTable.findUnique({ where: { branchId_code: { branchId, code: input.code } } });
  if (existing) throw AppError.conflict('A table with this code already exists in this branch');

  return prisma.restaurantTable.create({
    data: { branchId, zoneId: input.zoneId, code: input.code, capacity: input.capacity },
    include: { zone: true },
  });
}

export async function updateTableStatus(id: string, input: UpdateTableStatusInput) {
  const table = await prisma.restaurantTable.findUnique({ where: { id } });
  if (!table) throw AppError.notFound('Table not found');

  return prisma.restaurantTable.update({ where: { id }, data: { status: input.status }, include: { zone: true } });
}
