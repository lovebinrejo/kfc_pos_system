import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as feedbackService from './feedback.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

function requireCustomer(req: Request) {
  if (!req.customer) throw AppError.unauthorized();
  return req.customer;
}

export const createFeedbackHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await feedbackService.createFeedback(requireCustomer(req).sub, req.body));
});

export const getMyFeedbackHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await feedbackService.getMyFeedback(requireCustomer(req).sub));
});

export const listFeedbackHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await feedbackService.listFeedback(requireStaff(req).branchId));
});

export const respondToFeedbackHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await feedbackService.respondToFeedback(req.params.id, staff.sub, req.body));
});
