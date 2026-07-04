import { z } from 'zod';

export const updateCustomerProfileSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  dob: z.string().optional(),
  gender: z.string().optional(),
  smsMarketingOptIn: z.boolean().optional(),
  whatsappMarketingOptIn: z.boolean().optional(),
  emailOptIn: z.boolean().optional(),
});
export type UpdateCustomerProfileInput = z.infer<typeof updateCustomerProfileSchema>;

export const verifyOrderOtpSchema = z.object({
  code: z.string().length(6),
});
export type VerifyOrderOtpInput = z.infer<typeof verifyOrderOtpSchema>;
