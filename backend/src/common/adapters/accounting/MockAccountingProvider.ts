import crypto from 'node:crypto';
import type { AccountingProvider, JournalEntryData } from './AccountingProvider.interface';

/**
 * Our own JournalEntry/JournalLine tables (see accounting.service.ts) are always
 * the source of truth. This adapter just simulates handing the same entry off to
 * an external ledger (Tally/QuickBooks/Zoho) — swap it for a real one later with
 * no change to the posting call sites.
 */
export class MockAccountingProvider implements AccountingProvider {
  readonly name = 'mock';

  async postJournalEntry(entry: JournalEntryData): Promise<{ success: boolean; providerReference: string }> {
    console.log(`[MockAccountingProvider] Posted journal entry ${entry.referenceType}:${entry.referenceId} — ${entry.description}`);
    return { success: true, providerReference: `mock_journal_${crypto.randomUUID()}` };
  }
}
