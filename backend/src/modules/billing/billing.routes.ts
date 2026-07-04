import { Router } from 'express';
import { createPaymentSchema, requestQrPaymentSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  getInvoiceHandler,
  createPaymentHandler,
  requestQrPaymentHandler,
  confirmQrPaymentHandler,
} from './billing.controller';

export const invoicesRouter = Router();
invoicesRouter.use(requireStaffAuth);
invoicesRouter.get('/:id', getInvoiceHandler);
invoicesRouter.post('/:id/payments', requirePermission(Permission.ORDER_MANAGE), validate(createPaymentSchema), createPaymentHandler);
invoicesRouter.post(
  '/:id/payments/qr',
  requirePermission(Permission.ORDER_MANAGE),
  validate(requestQrPaymentSchema),
  requestQrPaymentHandler,
);

export const paymentsRouter = Router();
paymentsRouter.use(requireStaffAuth);
paymentsRouter.post('/:id/confirm-qr', requirePermission(Permission.ORDER_MANAGE), confirmQrPaymentHandler);
