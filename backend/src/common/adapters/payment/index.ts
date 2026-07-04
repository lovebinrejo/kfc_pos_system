import { env } from '../../../config/env';
import type { PaymentProvider } from './PaymentProvider.interface';
import { MockPaymentProvider } from './MockPaymentProvider';

function buildPaymentProvider(): PaymentProvider {
  switch (env.PAYMENT_PROVIDER) {
    case 'mock':
      return new MockPaymentProvider();
    case 'razorpay':
    case 'stripe':
      throw new Error(
        `PAYMENT_PROVIDER=${env.PAYMENT_PROVIDER} is not wired yet. Implement ${env.PAYMENT_PROVIDER}Provider.ts against PaymentProvider.interface.ts and register it here.`,
      );
    default:
      return new MockPaymentProvider();
  }
}

export const paymentProvider: PaymentProvider = buildPaymentProvider();
export type { PaymentProvider, ChargeInput, ChargeResult, RefundResult } from './PaymentProvider.interface';
