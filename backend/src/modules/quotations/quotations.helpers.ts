import crypto from 'node:crypto';

export function generateQuotationNumber(): string {
  return `QUO-${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(1000, 9999)}`;
}
