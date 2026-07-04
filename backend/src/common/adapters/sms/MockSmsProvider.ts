import type { SmsProvider } from './SmsProvider.interface';

/**
 * Simulates an SMS/OTP gateway (stand-in for Twilio/MSG91) so login and billing-OTP flows
 * work with no real telecom account. Messages are logged, not delivered.
 */
export class MockSmsProvider implements SmsProvider {
  readonly name = 'mock';

  async sendOtp(phone: string, code: string): Promise<void> {
    console.log(`[MockSmsProvider] OTP for ${phone}: ${code}`);
  }

  async sendMessage(phone: string, text: string): Promise<void> {
    console.log(`[MockSmsProvider] SMS to ${phone}: ${text}`);
  }
}
