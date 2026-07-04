import { env } from '../../../config/env';
import type { PrintProvider } from './PrintProvider.interface';
import { MockPrintProvider } from './MockPrintProvider';

function buildPrintProvider(): PrintProvider {
  switch (env.PRINT_PROVIDER) {
    case 'mock':
      return new MockPrintProvider();
    case 'escpos':
      throw new Error(
        'PRINT_PROVIDER=escpos is not wired yet. Implement EscPosProvider.ts against PrintProvider.interface.ts and register it here.',
      );
    default:
      return new MockPrintProvider();
  }
}

export const printProvider: PrintProvider = buildPrintProvider();
export type { PrintProvider, ReceiptData, KotPrintData } from './PrintProvider.interface';
