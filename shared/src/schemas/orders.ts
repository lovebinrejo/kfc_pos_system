import { z } from 'zod';
import { officerCredentialSchema } from './common';

const orderItemInputSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  quantity: z.number().int().min(1),
  specialInstructions: z.string().optional(),
  modifierOptionIds: z.array(z.string().uuid()).default([]),
});
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;

export const createOrderSchema = z.object({
  type: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']),
  tableId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  terminalId: z.string().uuid(),
  shiftId: z.string().uuid(),
  idempotencyKey: z.string().min(1),
  notes: z.string().optional(),
  items: z.array(orderItemInputSchema).min(1),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const addOrderItemsSchema = z.object({
  items: z.array(orderItemInputSchema).min(1),
});
export type AddOrderItemsInput = z.infer<typeof addOrderItemsSchema>;

export const voidOrderItemSchema = z.object({
  reason: z.string().min(1),
  officerCredential: officerCredentialSchema.optional(),
});
export type VoidOrderItemInput = z.infer<typeof voidOrderItemSchema>;

export const voidOrderSchema = z.object({
  reason: z.string().min(1),
  officerCredential: officerCredentialSchema.optional(),
});
export type VoidOrderInput = z.infer<typeof voidOrderSchema>;

export const updateOrderStatusSchema = z.object({
  status: z.literal('SERVED'),
});
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
