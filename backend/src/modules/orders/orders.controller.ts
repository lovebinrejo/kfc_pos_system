import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as ordersService from './orders.service';
import { fireKot } from '../kot/kot.service';
import { generateInvoice } from '../billing/billing.service';
import { applyDiscount, removeDiscount } from '../discounts/discounts.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listOrdersHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await ordersService.listOrders(staff.branchId, req.query.status as string | undefined));
});

export const getOrderHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ordersService.getOrder(req.params.id));
});

export const getActiveOrderForTableHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ordersService.getActiveOrderForTable(req.params.tableId));
});

export const createOrderHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await ordersService.createOrder(staff.branchId, staff.sub, req.body));
});

export const addOrderItemsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ordersService.addOrderItems(req.params.id, req.body));
});

export const voidOrderItemHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await ordersService.voidOrderItem(req.params.id, req.params.itemId, req.body, staff.sub, req.officerApproval));
});

export const voidOrderHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await ordersService.voidOrder(req.params.id, req.body, staff.sub, req.officerApproval));
});

export const markOrderServedHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await ordersService.markOrderServed(req.params.id, staff.sub));
});

export const fireKotHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await fireKot(req.params.id, staff.sub));
});

export const generateInvoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await generateInvoice(req.params.id));
});

export const applyDiscountHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await applyDiscount(req.params.id, staff.sub, req.body, req.officerApproval));
});

export const removeDiscountHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await removeDiscount(req.params.id, req.params.discountId));
});

export const requestOrderOtpHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ordersService.requestOrderOtp(req.params.id));
});

export const verifyOrderOtpHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ordersService.verifyOrderOtp(req.params.id, req.body.code));
});
