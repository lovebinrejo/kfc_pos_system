import { z } from 'zod';

export const createLoyaltyTierSchema = z.object({
  name: z.string().min(1),
  minPoints: z.number().int().min(0).default(0),
  earnMultiplier: z.number().min(0).default(1),
  benefits: z.string().optional(),
});
export type CreateLoyaltyTierInput = z.infer<typeof createLoyaltyTierSchema>;
