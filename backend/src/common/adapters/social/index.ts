import { env } from '../../../config/env';
import type { SocialProvider } from './SocialProvider.interface';
import { MockSocialProvider } from './MockSocialProvider';

function buildSocialProvider(): SocialProvider {
  switch (env.SOCIAL_PROVIDER) {
    case 'mock':
      return new MockSocialProvider();
    case 'meta':
    case 'linkedin':
      throw new Error(
        `SOCIAL_PROVIDER=${env.SOCIAL_PROVIDER} is not wired yet. Implement ${env.SOCIAL_PROVIDER}Provider.ts against SocialProvider.interface.ts and register it here.`,
      );
    default:
      return new MockSocialProvider();
  }
}

export const socialProvider: SocialProvider = buildSocialProvider();
export type { SocialProvider, SendMessageInput, SendMessageResult, SocialChannel } from './SocialProvider.interface';
