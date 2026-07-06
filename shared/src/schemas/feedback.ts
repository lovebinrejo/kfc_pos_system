import { z } from 'zod';

export const createFeedbackSchema = z.object({
  orderId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});
export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;

export const respondToFeedbackSchema = z.object({
  response: z.string().min(1),
});
export type RespondToFeedbackInput = z.infer<typeof respondToFeedbackSchema>;
