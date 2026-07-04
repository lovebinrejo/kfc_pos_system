import { env } from '../../../config/env';
import type { AccountingProvider } from './AccountingProvider.interface';
import { MockAccountingProvider } from './MockAccountingProvider';

function buildAccountingProvider(): AccountingProvider {
  switch (env.ACCOUNTING_PROVIDER) {
    case 'mock':
      return new MockAccountingProvider();
    case 'tally':
    case 'quickbooks':
      throw new Error(
        `ACCOUNTING_PROVIDER=${env.ACCOUNTING_PROVIDER} is not wired yet. Implement a provider against AccountingProvider.interface.ts and register it here.`,
      );
    default:
      return new MockAccountingProvider();
  }
}

export const accountingProvider: AccountingProvider = buildAccountingProvider();
export type { AccountingProvider, JournalEntryData, JournalLineData } from './AccountingProvider.interface';
