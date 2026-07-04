import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateModifierGroupInput, UpdateModifierGroupInput } from '@pos/shared';

const include = { options: true } as const;

export function listModifierGroups() {
  return prisma.modifierGroup.findMany({ include, orderBy: { name: 'asc' } });
}

export async function createModifierGroup(input: CreateModifierGroupInput) {
  return prisma.modifierGroup.create({
    data: {
      name: input.name,
      minSelect: input.minSelect,
      maxSelect: input.maxSelect,
      isRequired: input.isRequired,
      options: { createMany: { data: input.options } },
    },
    include,
  });
}

export async function updateModifierGroup(id: string, input: UpdateModifierGroupInput) {
  const modifierGroup = await prisma.modifierGroup.findUnique({ where: { id } });
  if (!modifierGroup) throw AppError.notFound('Modifier group not found');

  return prisma.$transaction(async (tx) => {
    if (input.options) {
      await tx.modifierOption.deleteMany({ where: { modifierGroupId: id } });
    }

    return tx.modifierGroup.update({
      where: { id },
      data: {
        name: input.name,
        minSelect: input.minSelect,
        maxSelect: input.maxSelect,
        isRequired: input.isRequired,
        options: input.options ? { createMany: { data: input.options } } : undefined,
      },
      include,
    });
  });
}
