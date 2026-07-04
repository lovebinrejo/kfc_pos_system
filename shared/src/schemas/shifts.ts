import { z } from 'zod';
import { officerCredentialSchema } from './common';

export const openShiftSchema = z.object({
  terminalId: z.string().uuid(),
  openingCash: z.number().min(0),
});
export type OpenShiftInput = z.infer<typeof openShiftSchema>;

export const closeShiftSchema = z.object({
  closingCashCounted: z.number().min(0),
  officerCredential: officerCredentialSchema.optional(),
});
export type CloseShiftInput = z.infer<typeof closeShiftSchema>;

export const createCashMovementSchema = z.object({
  type: z.enum(['CASH_IN', 'CASH_OUT', 'PETTY_EXPENSE']),
  amount: z.number().positive(),
  reason: z.string().optional(),
});
export type CreateCashMovementInput = z.infer<typeof createCashMovementSchema>;
