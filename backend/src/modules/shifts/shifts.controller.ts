import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as shiftsService from './shifts.service';

export const getOpenShiftForTerminalHandler = asyncHandler(async (req: Request, res: Response) => {
  const shift = await shiftsService.getOpenShiftForTerminal(req.params.terminalId);
  res.json(shift);
});

export const getShiftHandler = asyncHandler(async (req: Request, res: Response) => {
  const shift = await shiftsService.getShift(req.params.id);
  if (!shift) throw AppError.notFound('Shift not found');
  res.json(shift);
});

export const openShiftHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.status(201).json(await shiftsService.openShift(req.staff.sub, req.body));
});

export const closeShiftHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await shiftsService.closeShift(req.params.id, req.body, req.officerApproval));
});

export const createCashMovementHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.status(201).json(await shiftsService.createCashMovement(req.params.id, req.staff.sub, req.body));
});
