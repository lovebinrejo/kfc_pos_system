import { z } from 'zod';

export const createTerminalSchema = z.object({
  branchId: z.string().uuid(),
  name: z.string().min(1),
  code: z.string().min(1),
});
export type CreateTerminalInput = z.infer<typeof createTerminalSchema>;

export const updateTerminalSchema = z.object({
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateTerminalInput = z.infer<typeof updateTerminalSchema>;
