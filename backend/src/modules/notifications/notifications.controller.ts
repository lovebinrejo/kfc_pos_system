import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as notificationsService from './notifications.service';

export const listStaffNotificationsHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.json(await notificationsService.listNotifications('STAFF', req.staff.sub));
});

export const staffUnreadCountHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.json({ count: await notificationsService.countUnread('STAFF', req.staff.sub) });
});

export const markStaffNotificationReadHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.json(await notificationsService.markRead('STAFF', req.staff.sub, req.params.id));
});

export const listCustomerNotificationsHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.customer) throw AppError.unauthorized();
  res.json(await notificationsService.listNotifications('CUSTOMER', req.customer.sub));
});

export const customerUnreadCountHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.customer) throw AppError.unauthorized();
  res.json({ count: await notificationsService.countUnread('CUSTOMER', req.customer.sub) });
});

export const markCustomerNotificationReadHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.customer) throw AppError.unauthorized();
  res.json(await notificationsService.markRead('CUSTOMER', req.customer.sub, req.params.id));
});
