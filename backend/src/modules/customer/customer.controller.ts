import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as customerService from './customer.service';

function requireCustomer(req: Request) {
  if (!req.customer) throw AppError.unauthorized();
  return req.customer;
}

export const getMenuHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await customerService.getMenu());
});

export const getProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await customerService.getProfile(requireCustomer(req).sub));
});

export const updateProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await customerService.updateProfile(requireCustomer(req).sub, req.body));
});

export const getOrderHistoryHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await customerService.getOrderHistory(requireCustomer(req).sub));
});

export const getLoyaltySummaryHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await customerService.getLoyaltySummary(requireCustomer(req).sub));
});

export const getEligibleOffersHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await customerService.getEligibleOffers(requireCustomer(req).sub));
});
