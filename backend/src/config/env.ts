import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  JWT_STAFF_ACCESS_SECRET: z.string().min(1),
  JWT_STAFF_REFRESH_SECRET: z.string().min(1),
  JWT_CUSTOMER_SECRET: z.string().min(1),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),

  PAYMENT_PROVIDER: z.enum(['mock', 'razorpay', 'stripe']).default('mock'),
  SMS_PROVIDER: z.enum(['mock', 'twilio', 'msg91']).default('mock'),
  SOCIAL_PROVIDER: z.enum(['mock', 'meta', 'linkedin']).default('mock'),
  PRINT_PROVIDER: z.enum(['mock', 'escpos']).default('mock'),
  ACCOUNTING_PROVIDER: z.enum(['mock', 'tally', 'quickbooks']).default('mock'),

  CORS_ORIGIN: z.string().default('http://localhost:3000'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
