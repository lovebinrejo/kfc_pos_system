import { z } from 'zod';

export const createExpenseCategorySchema = z.object({
  name: z.string().min(1),
});
export type CreateExpenseCategoryInput = z.infer<typeof createExpenseCategorySchema>;

export const createExpenseSchema = z.object({
  categoryId: z.string().uuid(),
  amount: z.number().positive(),
  vendor: z.string().optional(),
  description: z.string().optional(),
  paidFromTill: z.boolean().default(false),
  shiftId: z.string().uuid().optional(),
});
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const rejectExpenseSchema = z.object({
  reason: z.string().min(1),
});
export type RejectExpenseInput = z.infer<typeof rejectExpenseSchema>;
