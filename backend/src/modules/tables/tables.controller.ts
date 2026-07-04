import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as tablesService from './tables.service';

function requireBranchId(req: Request): string {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff.branchId;
}

export const listZonesHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await tablesService.listZones(requireBranchId(req)));
});

export const createZoneHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await tablesService.createZone(requireBranchId(req), req.body));
});

export const listTablesHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await tablesService.listTables(requireBranchId(req)));
});

export const createTableHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await tablesService.createTable(requireBranchId(req), req.body));
});

export const updateTableStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await tablesService.updateTableStatus(req.params.id, req.body));
});
