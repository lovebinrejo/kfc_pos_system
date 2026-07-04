import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as quotationsService from './quotations.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listQuotationsHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await quotationsService.listQuotations(staff.branchId));
});

export const getQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await quotationsService.getQuotation(req.params.id));
});

export const createQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await quotationsService.createQuotation(staff.branchId, staff.sub, req.body));
});

export const sendQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await quotationsService.sendQuotation(req.params.id));
});

export const acceptQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await quotationsService.acceptQuotation(req.params.id));
});

export const convertQuotationHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await quotationsService.convertQuotationToOrder(req.params.id, staff.sub, req.body));
});
