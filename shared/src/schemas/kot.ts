import { z } from 'zod';

export const updateKotStatusSchema = z.object({
  status: z.enum(['NEW', 'ACKNOWLEDGED', 'PREPARING', 'READY', 'SERVED']),
});
export type UpdateKotStatusInput = z.infer<typeof updateKotStatusSchema>;

export const updateKotItemStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'READY', 'SERVED']),
});
export type UpdateKotItemStatusInput = z.infer<typeof updateKotItemStatusSchema>;
