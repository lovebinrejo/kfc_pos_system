import { prisma } from '../../common/prisma';
import type { CreateSupplierInput } from '@pos/shared';

export function listSuppliers() {
  return prisma.supplier.findMany({ orderBy: { name: 'asc' } });
}

export function createSupplier(input: CreateSupplierInput) {
  return prisma.supplier.create({ data: input });
}
