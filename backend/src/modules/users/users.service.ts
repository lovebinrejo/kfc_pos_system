import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { hashSecret } from '../../common/utils/hash';
import type { CreateUserInput, UpdateUserInput } from '@pos/shared';

const userListSelect = {
  id: true,
  employeeCode: true,
  name: true,
  email: true,
  phone: true,
  isActive: true,
  hireDate: true,
  branch: { select: { id: true, name: true } },
  role: { select: { id: true, name: true } },
} as const;

export function listUsers() {
  return prisma.user.findMany({ select: userListSelect, orderBy: { createdAt: 'desc' } });
}

export async function createUser(input: CreateUserInput) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: input.email }, { employeeCode: input.employeeCode }] },
  });
  if (existing) throw AppError.conflict('A user with this email or employee code already exists');

  const passwordHash = await hashSecret(input.password);
  const pinCodeHash = input.pin ? await hashSecret(input.pin) : undefined;

  return prisma.user.create({
    data: {
      branchId: input.branchId,
      employeeCode: input.employeeCode,
      name: input.name,
      email: input.email,
      phone: input.phone,
      roleId: input.roleId,
      passwordHash,
      pinCodeHash,
    },
    select: userListSelect,
  });
}

export async function updateUser(id: string, input: UpdateUserInput) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw AppError.notFound('User not found');

  const passwordHash = input.password ? await hashSecret(input.password) : undefined;
  const pinCodeHash = input.pin ? await hashSecret(input.pin) : undefined;

  return prisma.user.update({
    where: { id },
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      roleId: input.roleId,
      isActive: input.isActive,
      ...(passwordHash ? { passwordHash } : {}),
      ...(pinCodeHash ? { pinCodeHash } : {}),
    },
    select: userListSelect,
  });
}

export function listRoles() {
  return prisma.role.findMany({
    include: { rolePermissions: { include: { permission: true } } },
    orderBy: { name: 'asc' },
  });
}
