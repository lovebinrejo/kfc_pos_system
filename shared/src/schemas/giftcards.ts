import { z } from 'zod';

export const issueGiftCardSchema = z.object({
  initialBalance: z.number().positive(),
  customerPhone: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  expiresAt: z.string().optional(),
});
export type IssueGiftCardInput = z.infer<typeof issueGiftCardSchema>;

export const reloadGiftCardSchema = z.object({
  amount: z.number().positive(),
});
export type ReloadGiftCardInput = z.infer<typeof reloadGiftCardSchema>;
