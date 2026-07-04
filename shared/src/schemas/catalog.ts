import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(1),
  sortOrder: z.number().int().default(0),
  imageUrl: z.string().optional(),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  sortOrder: z.number().int().optional(),
  imageUrl: z.string().optional(),
  isActive: z.boolean().optional(),
});
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

const taxComponentSchema = z.object({
  name: z.string().min(1),
  ratePercent: z.number().min(0).max(100),
});

export const createTaxGroupSchema = z.object({
  name: z.string().min(1),
  components: z.array(taxComponentSchema).min(1),
});
export type CreateTaxGroupInput = z.infer<typeof createTaxGroupSchema>;

export const updateTaxGroupSchema = z.object({
  name: z.string().min(1).optional(),
  components: z.array(taxComponentSchema).min(1).optional(),
});
export type UpdateTaxGroupInput = z.infer<typeof updateTaxGroupSchema>;

const modifierOptionSchema = z.object({
  name: z.string().min(1),
  priceDelta: z.number().default(0),
});

export const createModifierGroupSchema = z.object({
  name: z.string().min(1),
  minSelect: z.number().int().min(0).default(0),
  maxSelect: z.number().int().min(1).default(1),
  isRequired: z.boolean().default(false),
  options: z.array(modifierOptionSchema).min(1),
});
export type CreateModifierGroupInput = z.infer<typeof createModifierGroupSchema>;

export const updateModifierGroupSchema = z.object({
  name: z.string().min(1).optional(),
  minSelect: z.number().int().min(0).optional(),
  maxSelect: z.number().int().min(1).optional(),
  isRequired: z.boolean().optional(),
  options: z.array(modifierOptionSchema).min(1).optional(),
});
export type UpdateModifierGroupInput = z.infer<typeof updateModifierGroupSchema>;

const productVariantSchema = z.object({
  name: z.string().min(1),
  priceDelta: z.number().default(0),
  skuSuffix: z.string().optional(),
});

const comboComponentSchema = z.object({
  componentProductId: z.string().uuid(),
  quantity: z.number().int().min(1).default(1),
  allowSubstitution: z.boolean().default(false),
});

export const createProductSchema = z.object({
  categoryId: z.string().uuid(),
  sku: z.string().min(1),
  barcode: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  name: z.string().min(1),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  basePrice: z.number().min(0),
  taxGroupId: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().uuid().optional()),
  isCombo: z.boolean().default(false),
  trackInventory: z.boolean().default(false),
  variants: z.array(productVariantSchema).default([]),
  modifierGroupIds: z.array(z.string().uuid()).default([]),
  comboComponents: z.array(comboComponentSchema).default([]),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.object({
  categoryId: z.string().uuid().optional(),
  sku: z.string().min(1).optional(),
  barcode: z.string().min(1).nullable().optional(),
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  basePrice: z.number().min(0).optional(),
  taxGroupId: z.string().uuid().nullable().optional(),
  isCombo: z.boolean().optional(),
  trackInventory: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  variants: z.array(productVariantSchema).optional(),
  modifierGroupIds: z.array(z.string().uuid()).optional(),
  comboComponents: z.array(comboComponentSchema).optional(),
});
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
