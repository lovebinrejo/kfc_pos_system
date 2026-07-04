import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as kotService from './kot.service';

export const listKotQueueHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  const station = (req.query.station as string | undefined) ?? 'KITCHEN';
  res.json(await kotService.listKotQueue(req.staff.branchId, station));
});

export const updateKotStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await kotService.updateKotStatus(req.params.id, req.body));
});

export const updateKotItemStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await kotService.updateKotItemStatus(req.params.id, req.body));
});
