import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as reportsService from './reports.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

function range(req: Request) {
  return { from: req.query.from as string | undefined, to: req.query.to as string | undefined };
}

export const getSalesReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getSalesReport(requireStaff(req).branchId, range(req)));
});

export const getTaxReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getTaxReport(requireStaff(req).branchId, range(req)));
});

export const getInventoryReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getInventoryValuationReport(requireStaff(req).branchId));
});

export const getPurchasesReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getPurchasesReport(requireStaff(req).branchId, range(req)));
});

export const getStockAuditVarianceReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getStockAuditVarianceReport(requireStaff(req).branchId, range(req)));
});

export const getGiftCardLiabilityReportHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await reportsService.getGiftCardLiabilityReport());
});

export const getExpenseReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getExpenseReport(requireStaff(req).branchId, range(req)));
});

export const getLoyaltyReportHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await reportsService.getLoyaltyReport(range(req)));
});
