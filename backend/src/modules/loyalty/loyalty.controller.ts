import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as loyaltyService from './loyalty.service';

export const listTiersHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await loyaltyService.listTiers());
});

export const createTierHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await loyaltyService.createTier(req.body));
});
