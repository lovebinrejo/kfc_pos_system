import { z } from 'zod';
import { officerCredentialSchema } from './common';

export const createDiscountSchema = z
  .object({
    code: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined)),
    name: z.string().min(1),
    kind: z.enum(['PERCENTAGE', 'FLAT', 'BOGO']),
    value: z.number().min(0).default(0),
    minOrderAmount: z.number().min(0).optional(),
    maxDiscountAmount: z.number().min(0).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    usageLimitTotal: z.number().int().positive().optional(),
    usageLimitPerCustomer: z.number().int().positive().optional(),
    autoApproveUnderAmount: z.number().min(0).optional(),
    appliesTo: z.enum(['ORDER', 'CATEGORY', 'PRODUCT']).default('ORDER'),
    targetProductId: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.string().uuid().optional()),
    targetCategoryId: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.string().uuid().optional()),
    buyQuantity: z.number().int().positive().optional(),
    getQuantity: z.number().int().positive().optional(),
    getDiscountPercent: z.number().min(0).max(100).optional(),
    segmentId: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((v) => v.kind !== 'BOGO' || (v.buyQuantity && v.getQuantity && v.targetProductId), {
    message: 'BOGO discounts require buyQuantity, getQuantity, and a target product',
    path: ['kind'],
  });
export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;

export const updateDiscountSchema = z.object({
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  segmentId: z.string().nullable().optional(),
});
export type UpdateDiscountInput = z.infer<typeof updateDiscountSchema>;

export const applyDiscountSchema = z
  .object({
    code: z.string().optional(),
    discountId: z.string().uuid().optional(),
    officerCredential: officerCredentialSchema.optional(),
  })
  .refine((v) => v.code || v.discountId, { message: 'code or discountId is required' });
export type ApplyDiscountInput = z.infer<typeof applyDiscountSchema>;
