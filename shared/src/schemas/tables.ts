import { z } from 'zod';

export const createDiningZoneSchema = z.object({
  name: z.string().min(1),
});
export type CreateDiningZoneInput = z.infer<typeof createDiningZoneSchema>;

export const createTableSchema = z.object({
  zoneId: z.string().uuid().optional(),
  code: z.string().min(1),
  capacity: z.number().int().min(1).default(2),
});
export type CreateTableInput = z.infer<typeof createTableSchema>;

export const updateTableStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'OUT_OF_SERVICE']),
});
export type UpdateTableStatusInput = z.infer<typeof updateTableStatusSchema>;
