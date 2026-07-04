import crypto from 'node:crypto';
import type { SendMessageInput, SendMessageResult, SocialProvider } from './SocialProvider.interface';

/**
 * Simulates WhatsApp Business API / Facebook / LinkedIn sends (stand-in for Meta Graph API,
 * LinkedIn Marketing API) so campaign sending works with no real business/ad accounts.
 */
export class MockSocialProvider implements SocialProvider {
  readonly name = 'mock';

  async sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
    console.log(`[MockSocialProvider] ${input.channel} -> ${input.recipient}: ${input.content}`);
    return { success: true, providerMessageId: `mock_msg_${crypto.randomUUID()}` };
  }
}
