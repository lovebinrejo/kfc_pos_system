import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as accountingService from './accounting.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listJournalEntriesHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(
    await accountingService.listJournalEntries(staff.branchId, {
      referenceType: req.query.referenceType as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
    }),
  );
});

export const exportJournalCsvHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  const csv = await accountingService.exportJournalCsv(staff.branchId);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="journal-entries.csv"');
  res.send(csv);
});
