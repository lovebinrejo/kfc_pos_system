import crypto from 'node:crypto';
import type { ChargeInput, ChargeResult, PaymentProvider, QrChargeResult, RefundResult } from './PaymentProvider.interface';

/**
 * Simulates a payment gateway so the app runs end-to-end with no real merchant account.
 * A charge for exactly 13.13 is treated as a forced-failure test case; everything else succeeds.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';

  async charge(input: ChargeInput): Promise<ChargeResult> {
    const providerReferenceId = `mock_pay_${crypto.randomUUID()}`;
    const forcedFailure = input.amount === 13.13;

    return {
      success: !forcedFailure,
      providerReferenceId,
      rawResponse: {
        provider: this.name,
        status: forcedFailure ? 'FAILED' : 'SUCCESS',
        amount: input.amount,
        method: input.method,
        simulatedAt: new Date().toISOString(),
      },
    };
  }

  async generateQr(amount: number): Promise<QrChargeResult> {
    const providerReferenceId = `mock_qr_${crypto.randomUUID()}`;
    return {
      providerReferenceId,
      qrPayload: `upi://pay?pa=mock@kfcpos&pn=KFC%20POS%20System&am=${amount.toFixed(2)}&cu=INR&tr=${providerReferenceId}`,
    };
  }

  async refund(providerReferenceId: string, amount: number): Promise<RefundResult> {
    return {
      success: true,
      providerReferenceId: `mock_refund_${crypto.randomUUID()}`,
      rawResponse: {
        provider: this.name,
        originalReference: providerReferenceId,
        amount,
        status: 'REFUNDED',
        simulatedAt: new Date().toISOString(),
      },
    };
  }
}
