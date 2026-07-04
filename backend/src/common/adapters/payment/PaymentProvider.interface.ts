export interface ChargeInput {
  amount: number;
  method: 'CASH' | 'CARD' | 'UPI' | 'WALLET' | 'LOYALTY_POINTS';
  meta?: Record<string, unknown>;
}

export interface ChargeResult {
  success: boolean;
  providerReferenceId: string;
  rawResponse: Record<string, unknown>;
}

export interface RefundResult {
  success: boolean;
  providerReferenceId: string;
  rawResponse: Record<string, unknown>;
}

export interface QrChargeResult {
  providerReferenceId: string;
  qrPayload: string;
}

export interface PaymentProvider {
  readonly name: string;
  charge(input: ChargeInput): Promise<ChargeResult>;
  refund(providerReferenceId: string, amount: number): Promise<RefundResult>;
  /** Generates a scannable payment payload (e.g. UPI) for a pending QR-based charge. */
  generateQr(amount: number): Promise<QrChargeResult>;
}
