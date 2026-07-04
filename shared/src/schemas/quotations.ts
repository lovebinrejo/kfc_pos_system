import { z } from 'zod';

const quotationItemInputSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  quantity: z.number().int().min(1),
  specialInstructions: z.string().optional(),
  modifierOptionIds: z.array(z.string().uuid()).default([]),
});
export type QuotationItemInput = z.infer<typeof quotationItemInputSchema>;

export const createQuotationSchema = z.object({
  customerPhone: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  validUntil: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  notes: z.string().optional(),
  items: z.array(quotationItemInputSchema).min(1),
});
export type CreateQuotationInput = z.infer<typeof createQuotationSchema>;

export const convertQuotationSchema = z.object({
  terminalId: z.string().uuid(),
  shiftId: z.string().uuid(),
  type: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']),
  tableId: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().uuid().optional()),
});
export type ConvertQuotationInput = z.infer<typeof convertQuotationSchema>;
