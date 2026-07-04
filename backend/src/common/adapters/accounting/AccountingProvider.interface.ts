export interface JournalLineData {
  accountCode: string;
  debit: number;
  credit: number;
}

export interface JournalEntryData {
  branchId: string;
  entryDate: string;
  referenceType: string;
  referenceId: string;
  description: string;
  lines: JournalLineData[];
}

export interface AccountingProvider {
  readonly name: string;
  postJournalEntry(entry: JournalEntryData): Promise<{ success: boolean; providerReference: string }>;
}
