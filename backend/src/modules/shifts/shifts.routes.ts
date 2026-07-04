import { Router } from 'express';
import { openShiftSchema, closeShiftSchema, createCashMovementSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { attachOfficerApproval } from '../../common/middleware/officerApproval.middleware';
import {
  getOpenShiftForTerminalHandler,
  getShiftHandler,
  openShiftHandler,
  closeShiftHandler,
  createCashMovementHandler,
} from './shifts.controller';

export const shiftsRouter = Router();

shiftsRouter.use(requireStaffAuth);

shiftsRouter.get('/terminal/:terminalId/open', getOpenShiftForTerminalHandler);
shiftsRouter.get('/:id', getShiftHandler);
shiftsRouter.post('/open', requirePermission(Permission.SHIFT_OPEN), validate(openShiftSchema), openShiftHandler);
shiftsRouter.post(
  '/:id/close',
  requirePermission(Permission.SHIFT_CLOSE),
  validate(closeShiftSchema),
  attachOfficerApproval(Permission.CASH_RECONCILE_OVERRIDE),
  closeShiftHandler,
);
shiftsRouter.post('/:id/cash-movements', validate(createCashMovementSchema), createCashMovementHandler);
