import { z } from 'zod';

export const createUserSchema = z.object({
  branchId: z.string().uuid(),
  employeeCode: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
  pin: z.string().min(4).max(8).optional(),
  roleId: z.string().uuid(),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
  pin: z.string().min(4).max(8).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
