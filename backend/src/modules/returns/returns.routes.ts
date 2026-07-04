import { Router } from 'express';
import { createReturnSchema, rejectReturnSchema, approveReturnSchema, createExchangeSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { attachOfficerApproval } from '../../common/middleware/officerApproval.middleware';
import {
  listReturnsHandler,
  getReturnHandler,
  createReturnHandler,
  rejectReturnHandler,
  approveReturnHandler,
  createExchangeHandler,
} from './returns.controller';

export const returnsRouter = Router();

returnsRouter.use(requireStaffAuth);

returnsRouter.get('/', listReturnsHandler);
returnsRouter.get('/:id', getReturnHandler);
returnsRouter.post('/', requirePermission(Permission.ORDER_MANAGE), validate(createReturnSchema), createReturnHandler);
returnsRouter.post('/:id/reject', requirePermission(Permission.ORDER_MANAGE), validate(rejectReturnSchema), rejectReturnHandler);
returnsRouter.post(
  '/:id/approve',
  requirePermission(Permission.ORDER_MANAGE),
  validate(approveReturnSchema),
  attachOfficerApproval(Permission.PAYMENT_REFUND),
  approveReturnHandler,
);
returnsRouter.post(
  '/:id/exchange',
  requirePermission(Permission.ORDER_MANAGE),
  validate(createExchangeSchema),
  createExchangeHandler,
);
