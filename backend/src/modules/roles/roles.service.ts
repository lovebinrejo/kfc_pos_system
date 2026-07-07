import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CreateRoleInput, UpdateRoleInput, SetRolePermissionsInput } from '@pos/shared';

const roleSelect = {
  id: true,
  name: true,
  description: true,
  rolePermissions: { select: { permission: { select: { id: true, code: true } } } },
} as const;

export function listRoles() {
  return prisma.role.findMany({ select: roleSelect, orderBy: { name: 'asc' } });
}

export function listPermissions() {
  return prisma.permission.findMany({ select: { id: true, code: true, description: true }, orderBy: { code: 'asc' } });
}

export async function createRole(input: CreateRoleInput) {
  const existing = await prisma.role.findUnique({ where: { name: input.name } });
  if (existing) throw AppError.conflict('A role with this name already exists');

  return prisma.role.create({
    data: { name: input.name, description: input.description },
    select: roleSelect,
  });
}

export async function updateRole(id: string, input: UpdateRoleInput) {
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) throw AppError.notFound('Role not found');

  return prisma.role.update({ where: { id }, data: input, select: roleSelect });
}

export async function setRolePermissions(id: string, input: SetRolePermissionsInput) {
  const role = await prisma.role.findUnique({ where: { id } });
  if (!role) throw AppError.notFound('Role not found');

  const permissions = await prisma.permission.findMany({ where: { code: { in: input.permissionCodes } } });

  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { roleId: id } }),
    prisma.rolePermission.createMany({
      data: permissions.map((p) => ({ roleId: id, permissionId: p.id })),
      skipDuplicates: true,
    }),
  ]);

  return prisma.role.findUniqueOrThrow({ where: { id }, select: roleSelect });
}
