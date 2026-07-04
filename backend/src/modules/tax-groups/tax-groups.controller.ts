import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as taxGroupsService from './tax-groups.service';

export const listTaxGroupsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await taxGroupsService.listTaxGroups());
});

export const createTaxGroupHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await taxGroupsService.createTaxGroup(req.body));
});

export const updateTaxGroupHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await taxGroupsService.updateTaxGroup(req.params.id, req.body));
});
