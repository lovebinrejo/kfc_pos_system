import { z } from 'zod';
import { CampaignChannel } from '../enums';

export const segmentCriteriaSchema = z.object({
  tierId: z.string().optional(),
  minLoyaltyPoints: z.number().int().nonnegative().optional(),
  minOrderCount: z.number().int().nonnegative().optional(),
  inactiveSinceDays: z.number().int().positive().optional(),
  optInChannel: z.enum(['sms', 'whatsapp', 'email']).optional(),
});
export type SegmentCriteria = z.infer<typeof segmentCriteriaSchema>;

export const createSegmentSchema = z.object({
  name: z.string().min(1),
  criteria: segmentCriteriaSchema,
});
export type CreateSegmentInput = z.infer<typeof createSegmentSchema>;

export const updateSegmentSchema = z.object({
  name: z.string().min(1).optional(),
  criteria: segmentCriteriaSchema.optional(),
});
export type UpdateSegmentInput = z.infer<typeof updateSegmentSchema>;

export const createCampaignSchema = z.object({
  name: z.string().min(1),
  channel: z.nativeEnum(CampaignChannel),
  messageTemplate: z.string().min(1),
  linkedDiscountId: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  segmentId: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
  scheduledAt: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export const updateCampaignSchema = z.object({
  name: z.string().min(1).optional(),
  messageTemplate: z.string().min(1).optional(),
  linkedDiscountId: z.string().nullable().optional(),
  segmentId: z.string().nullable().optional(),
  scheduledAt: z.string().nullable().optional(),
});
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
