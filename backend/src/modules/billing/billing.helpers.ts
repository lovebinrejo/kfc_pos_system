import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/** Atomically increments the branch's gapless invoice counter and returns the next invoice number. */
export async function nextInvoiceNumber(tx: Tx, branchId: string): Promise<string> {
  const series = 'INV';
  const periodKey = String(new Date().getFullYear());

  await tx.invoiceCounter.upsert({
    where: { branchId_series_periodKey: { branchId, series, periodKey } },
    create: { branchId, series, periodKey, lastNumber: 0 },
    update: {},
  });

  const rows = await tx.$queryRaw<{ lastNumber: number }[]>`
    UPDATE "InvoiceCounter" SET "lastNumber" = "lastNumber" + 1
    WHERE "branchId" = ${branchId} AND "series" = ${series} AND "periodKey" = ${periodKey}
    RETURNING "lastNumber"
  `;

  const lastNumber = rows[0]?.lastNumber ?? 1;
  return `${series}-${periodKey}-${String(lastNumber).padStart(6, '0')}`;
}
