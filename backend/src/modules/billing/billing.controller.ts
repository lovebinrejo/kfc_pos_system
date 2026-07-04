import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as billingService from './billing.service';

export const getInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await billingService.getInvoice(req.params.id));
});

export const createPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.status(201).json(await billingService.createPayment(req.params.id, req.staff.sub, req.body));
});

export const requestQrPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await billingService.requestQrPayment(req.params.id, req.body));
});

export const confirmQrPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await billingService.confirmQrPayment(req.params.id));
});
