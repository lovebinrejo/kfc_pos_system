import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as returnsService from './returns.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listReturnsHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await returnsService.listReturns(staff.branchId));
});

export const getReturnHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await returnsService.getReturn(req.params.id));
});

export const createReturnHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await returnsService.createReturn(staff.sub, req.body));
});

export const rejectReturnHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await returnsService.rejectReturn(req.params.id, req.body.reason));
});

export const approveReturnHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await returnsService.approveReturn(req.params.id, req.officerApproval));
});

export const createExchangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await returnsService.createExchange(req.params.id, staff.sub, req.body));
});
