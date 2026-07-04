import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { accountingProvider } from '../../common/adapters/accounting';
import type { JournalLineData } from '../../common/adapters/accounting';

/**
 * The single entry point every module (billing, purchasing, returns, stock
 * audits, expenses) posts through. Our own JournalEntry/JournalLine tables are
 * the source of truth; the provider call is a best-effort hand-off to an
 * external ledger and never blocks or reverses the local posting.
 */
export async function postJournalEntry(
  branchId: string,
  referenceType: string,
  referenceId: string,
  description: string,
  lines: JournalLineData[],
) {
  const totalDebit = lines.reduce((sum, l) => sum.add(l.debit), new Prisma.Decimal(0));
  const totalCredit = lines.reduce((sum, l) => sum.add(l.credit), new Prisma.Decimal(0));
  if (!totalDebit.equals(totalCredit)) {
    throw AppError.badRequest(
      `Journal entry is not balanced: debit ${totalDebit.toFixed(2)} vs credit ${totalCredit.toFixed(2)}`,
      'JOURNAL_ENTRY_UNBALANCED',
    );
  }
  if (totalDebit.equals(0)) return null;

  const entryDate = new Date();
  const entry = await prisma.journalEntry.create({
    data: {
      branchId,
      entryDate,
      referenceType,
      referenceId,
      description,
      lines: { create: lines.map((l) => ({ accountCode: l.accountCode, debit: l.debit, credit: l.credit })) },
    },
    include: { lines: true },
  });

  await accountingProvider.postJournalEntry({
    branchId,
    entryDate: entryDate.toISOString(),
    referenceType,
    referenceId,
    description,
    lines,
  });

  return entry;
}

export function listJournalEntries(branchId: string, filters: { referenceType?: string; from?: string; to?: string }) {
  return prisma.journalEntry.findMany({
    where: {
      branchId,
      referenceType: filters.referenceType,
      entryDate: {
        gte: filters.from ? new Date(filters.from) : undefined,
        lte: filters.to ? new Date(filters.to) : undefined,
      },
    },
    include: { lines: true },
    orderBy: { entryDate: 'desc' },
    take: 500,
  });
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export async function exportJournalCsv(branchId: string): Promise<string> {
  const entries = await listJournalEntries(branchId, {});
  const header = ['Date', 'Reference Type', 'Reference ID', 'Description', 'Account Code', 'Debit', 'Credit'];
  const rows: string[] = [header.join(',')];

  for (const entry of entries) {
    for (const line of entry.lines) {
      rows.push(
        [
          entry.entryDate.toISOString(),
          entry.referenceType,
          entry.referenceId,
          csvEscape(entry.description),
          line.accountCode,
          line.debit.toFixed(2),
          line.credit.toFixed(2),
        ].join(','),
      );
    }
  }

  return rows.join('\n');
}
