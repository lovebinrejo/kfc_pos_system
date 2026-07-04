import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateCategoryInput, UpdateCategoryInput } from '@pos/shared';

export function listCategories() {
  return prisma.category.findMany({ orderBy: { sortOrder: 'asc' } });
}

export async function createCategory(input: CreateCategoryInput) {
  return prisma.category.create({ data: input });
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) throw AppError.notFound('Category not found');

  return prisma.category.update({ where: { id }, data: input });
}
