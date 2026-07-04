import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as purchaseOrdersService from './purchase-orders.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listPurchaseOrdersHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await purchaseOrdersService.listPurchaseOrders(requireStaff(req).branchId));
});

export const getPurchaseOrderHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await purchaseOrdersService.getPurchaseOrder(req.params.id));
});

export const createPurchaseOrderHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await purchaseOrdersService.createPurchaseOrder(staff.branchId, staff.sub, req.body));
});

export const markOrderedHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await purchaseOrdersService.markOrdered(req.params.id));
});

export const receivePurchaseOrderHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await purchaseOrdersService.receivePurchaseOrder(req.params.id, staff.sub));
});
