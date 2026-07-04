import { Router } from 'express';
import { createQuotationSchema, convertQuotationSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listQuotationsHandler,
  getQuotationHandler,
  createQuotationHandler,
  sendQuotationHandler,
  acceptQuotationHandler,
  convertQuotationHandler,
} from './quotations.controller';

export const quotationsRouter = Router();

quotationsRouter.use(requireStaffAuth);

quotationsRouter.get('/', listQuotationsHandler);
quotationsRouter.get('/:id', getQuotationHandler);
quotationsRouter.post('/', requirePermission(Permission.ORDER_CREATE), validate(createQuotationSchema), createQuotationHandler);
quotationsRouter.post('/:id/send', requirePermission(Permission.ORDER_MANAGE), sendQuotationHandler);
quotationsRouter.post('/:id/accept', requirePermission(Permission.ORDER_MANAGE), acceptQuotationHandler);
quotationsRouter.post(
  '/:id/convert',
  requirePermission(Permission.ORDER_CREATE),
  validate(convertQuotationSchema),
  convertQuotationHandler,
);
