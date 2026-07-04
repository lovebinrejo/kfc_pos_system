import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as discountsService from './discounts.service';

export const listDiscountsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await discountsService.listDiscounts());
});

export const createDiscountHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await discountsService.createDiscount(req.body));
});

export const updateDiscountHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await discountsService.updateDiscount(req.params.id, req.body));
});
