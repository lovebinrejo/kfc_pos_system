import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as stockTransfersService from './stock-transfers.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listTransfersHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await stockTransfersService.listTransfers(requireStaff(req).branchId));
});

export const getTransferHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await stockTransfersService.getTransfer(req.params.id));
});

export const createTransferHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await stockTransfersService.createTransfer(staff.branchId, staff.sub, req.body));
});

export const dispatchTransferHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await stockTransfersService.dispatchTransfer(req.params.id, staff.sub));
});

export const receiveTransferHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await stockTransfersService.receiveTransfer(req.params.id, staff.sub));
});
