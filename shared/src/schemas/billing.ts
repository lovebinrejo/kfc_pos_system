import { z } from 'zod';

export const createPaymentSchema = z.object({
  method: z.enum(['CASH', 'CARD', 'WALLET', 'LOYALTY_POINTS', 'GIFT_CARD']),
  amount: z.number().positive(),
  giftCardCode: z.string().optional(),
  idempotencyKey: z.string().min(1),
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const requestQrPaymentSchema = z.object({
  amount: z.number().positive(),
  idempotencyKey: z.string().min(1),
});
export type RequestQrPaymentInput = z.infer<typeof requestQrPaymentSchema>;
