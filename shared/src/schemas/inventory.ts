import { z } from 'zod';

export const createIngredientSchema = z.object({
  name: z.string().min(1),
  unit: z.string().min(1),
  reorderLevel: z.number().min(0).default(0),
  unitCost: z.number().min(0).default(0),
});
export type CreateIngredientInput = z.infer<typeof createIngredientSchema>;

export const updateIngredientSchema = z.object({
  name: z.string().min(1).optional(),
  unit: z.string().min(1).optional(),
  reorderLevel: z.number().min(0).optional(),
  unitCost: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateIngredientInput = z.infer<typeof updateIngredientSchema>;

const recipeItemInputSchema = z.object({
  ingredientId: z.string().uuid(),
  quantityRequired: z.number().positive(),
  unit: z.string().min(1),
  productVariantId: z.string().uuid().optional(),
});

export const setRecipeSchema = z.object({
  items: z.array(recipeItemInputSchema),
});
export type SetRecipeInput = z.infer<typeof setRecipeSchema>;

export const adjustStockSchema = z.object({
  quantityDelta: z.number().refine((v) => v !== 0, 'Delta cannot be zero'),
  reason: z.string().min(1),
});
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

export const createSupplierSchema = z.object({
  name: z.string().min(1),
  contact: z.string().optional(),
});
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;

const purchaseOrderItemInputSchema = z.object({
  ingredientId: z.string().uuid(),
  quantity: z.number().positive(),
  unitCost: z.number().min(0),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid(),
  items: z.array(purchaseOrderItemInputSchema).min(1),
});
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;

export const submitStockAuditCountsSchema = z.object({
  items: z.array(z.object({ ingredientId: z.string().uuid(), countedQuantity: z.number().min(0) })).min(1),
});
export type SubmitStockAuditCountsInput = z.infer<typeof submitStockAuditCountsSchema>;

const stockTransferItemInputSchema = z.object({
  ingredientId: z.string().uuid(),
  quantity: z.number().positive(),
});

export const createStockTransferSchema = z.object({
  toBranchId: z.string().uuid(),
  items: z.array(stockTransferItemInputSchema).min(1),
});
export type CreateStockTransferInput = z.infer<typeof createStockTransferSchema>;
