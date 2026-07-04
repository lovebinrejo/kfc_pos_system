import { env } from '../../../config/env';
import type { SmsProvider } from './SmsProvider.interface';
import { MockSmsProvider } from './MockSmsProvider';

function buildSmsProvider(): SmsProvider {
  switch (env.SMS_PROVIDER) {
    case 'mock':
      return new MockSmsProvider();
    case 'twilio':
    case 'msg91':
      throw new Error(
        `SMS_PROVIDER=${env.SMS_PROVIDER} is not wired yet. Implement ${env.SMS_PROVIDER}Provider.ts against SmsProvider.interface.ts and register it here.`,
      );
    default:
      return new MockSmsProvider();
  }
}

export const smsProvider: SmsProvider = buildSmsProvider();
export type { SmsProvider } from './SmsProvider.interface';
