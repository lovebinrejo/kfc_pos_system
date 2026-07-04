export type SocialChannel = 'WHATSAPP' | 'FACEBOOK' | 'LINKEDIN' | 'SMS' | 'EMAIL';

export interface SendMessageInput {
  channel: SocialChannel;
  recipient: string;
  content: string;
}

export interface SendMessageResult {
  success: boolean;
  providerMessageId: string;
}

export interface SocialProvider {
  readonly name: string;
  sendMessage(input: SendMessageInput): Promise<SendMessageResult>;
}
