import { Router } from 'express';
import { createPurchaseOrderSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listPurchaseOrdersHandler,
  getPurchaseOrderHandler,
  createPurchaseOrderHandler,
  markOrderedHandler,
  receivePurchaseOrderHandler,
} from './purchase-orders.controller';

export const purchaseOrdersRouter = Router();

purchaseOrdersRouter.use(requireStaffAuth, requirePermission(Permission.INVENTORY_MANAGE));

purchaseOrdersRouter.get('/', listPurchaseOrdersHandler);
purchaseOrdersRouter.get('/:id', getPurchaseOrderHandler);
purchaseOrdersRouter.post('/', validate(createPurchaseOrderSchema), createPurchaseOrderHandler);
purchaseOrdersRouter.post('/:id/mark-ordered', markOrderedHandler);
purchaseOrdersRouter.post('/:id/receive', receivePurchaseOrderHandler);
