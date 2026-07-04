import { Router } from 'express';
import { createStockTransferSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listTransfersHandler,
  getTransferHandler,
  createTransferHandler,
  dispatchTransferHandler,
  receiveTransferHandler,
} from './stock-transfers.controller';

export const stockTransfersRouter = Router();

stockTransfersRouter.use(requireStaffAuth, requirePermission(Permission.INVENTORY_MANAGE));

stockTransfersRouter.get('/', listTransfersHandler);
stockTransfersRouter.get('/:id', getTransferHandler);
stockTransfersRouter.post('/', validate(createStockTransferSchema), createTransferHandler);
stockTransfersRouter.post('/:id/dispatch', dispatchTransferHandler);
stockTransfersRouter.post('/:id/receive', receiveTransferHandler);
