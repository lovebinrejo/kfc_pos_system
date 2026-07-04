import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateTaxGroupInput, UpdateTaxGroupInput } from '@pos/shared';

const include = { components: true } as const;

export function listTaxGroups() {
  return prisma.taxGroup.findMany({ include, orderBy: { name: 'asc' } });
}

export async function createTaxGroup(input: CreateTaxGroupInput) {
  const existing = await prisma.taxGroup.findUnique({ where: { name: input.name } });
  if (existing) throw AppError.conflict('A tax group with this name already exists');

  return prisma.taxGroup.create({
    data: {
      name: input.name,
      components: { createMany: { data: input.components } },
    },
    include,
  });
}

export async function updateTaxGroup(id: string, input: UpdateTaxGroupInput) {
  const taxGroup = await prisma.taxGroup.findUnique({ where: { id } });
  if (!taxGroup) throw AppError.notFound('Tax group not found');

  return prisma.$transaction(async (tx) => {
    if (input.components) {
      await tx.taxComponent.deleteMany({ where: { taxGroupId: id } });
    }

    return tx.taxGroup.update({
      where: { id },
      data: {
        name: input.name,
        components: input.components ? { createMany: { data: input.components } } : undefined,
      },
      include,
    });
  });
}
