import { z } from 'zod';
import { officerCredentialSchema } from './common';

const returnItemInputSchema = z.object({
  orderItemId: z.string().uuid(),
  quantity: z.number().int().min(1),
  decision: z.enum(['RESTOCK', 'WASTE']),
});
export type ReturnItemInput = z.infer<typeof returnItemInputSchema>;

export const createReturnSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().min(1),
  items: z.array(returnItemInputSchema).min(1),
});
export type CreateReturnInput = z.infer<typeof createReturnSchema>;

export const approveReturnSchema = z.object({
  officerCredential: officerCredentialSchema.optional(),
});
export type ApproveReturnInput = z.infer<typeof approveReturnSchema>;

export const rejectReturnSchema = z.object({
  reason: z.string().min(1),
});
export type RejectReturnInput = z.infer<typeof rejectReturnSchema>;

export const createExchangeSchema = z.object({
  replacementOrderId: z.string().uuid(),
});
export type CreateExchangeInput = z.infer<typeof createExchangeSchema>;
