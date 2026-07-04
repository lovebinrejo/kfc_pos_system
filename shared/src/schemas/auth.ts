import { z } from 'zod';

export const staffLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type StaffLoginInput = z.infer<typeof staffLoginSchema>;

export const staffPinLoginSchema = z.object({
  employeeCode: z.string().min(1),
  pin: z.string().min(4).max(8),
  terminalId: z.string().uuid(),
});
export type StaffPinLoginInput = z.infer<typeof staffPinLoginSchema>;

export const customerOtpRequestSchema = z.object({
  phone: z.string().min(7).max(15),
  purpose: z.enum(['CUSTOMER_LOGIN', 'CUSTOMER_SIGNUP', 'BILLING_VERIFICATION']).default('CUSTOMER_LOGIN'),
});
export type CustomerOtpRequestInput = z.infer<typeof customerOtpRequestSchema>;

export const customerOtpVerifySchema = z.object({
  phone: z.string().min(7).max(15),
  code: z.string().length(6),
  purpose: z.enum(['CUSTOMER_LOGIN', 'CUSTOMER_SIGNUP', 'BILLING_VERIFICATION']).default('CUSTOMER_LOGIN'),
});
export type CustomerOtpVerifyInput = z.infer<typeof customerOtpVerifySchema>;
