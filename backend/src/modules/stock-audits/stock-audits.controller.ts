import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as stockAuditsService from './stock-audits.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listAuditsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await stockAuditsService.listAudits(requireStaff(req).branchId));
});

export const getAuditHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await stockAuditsService.getAudit(req.params.id));
});

export const startAuditHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await stockAuditsService.startAudit(staff.branchId, staff.sub));
});

export const submitCountsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await stockAuditsService.submitCounts(req.params.id, req.body));
});

export const completeAuditHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await stockAuditsService.completeAudit(req.params.id, staff.sub));
});
