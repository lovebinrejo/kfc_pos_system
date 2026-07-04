export interface SmsProvider {
  readonly name: string;
  sendOtp(phone: string, code: string): Promise<void>;
  sendMessage(phone: string, text: string): Promise<void>;
}
