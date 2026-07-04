import { Router } from 'express';
import {
  createOrderSchema,
  addOrderItemsSchema,
  voidOrderItemSchema,
  voidOrderSchema,
  updateOrderStatusSchema,
  applyDiscountSchema,
  verifyOrderOtpSchema,
  Permission,
} from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { attachOfficerApproval } from '../../common/middleware/officerApproval.middleware';
import {
  listOrdersHandler,
  getOrderHandler,
  getActiveOrderForTableHandler,
  createOrderHandler,
  addOrderItemsHandler,
  voidOrderItemHandler,
  voidOrderHandler,
  markOrderServedHandler,
  fireKotHandler,
  generateInvoiceHandler,
  applyDiscountHandler,
  removeDiscountHandler,
  requestOrderOtpHandler,
  verifyOrderOtpHandler,
} from './orders.controller';

export const ordersRouter = Router();

ordersRouter.use(requireStaffAuth);

ordersRouter.get('/', listOrdersHandler);
ordersRouter.get('/active-for-table/:tableId', getActiveOrderForTableHandler);
ordersRouter.get('/:id', getOrderHandler);
ordersRouter.post('/', requirePermission(Permission.ORDER_CREATE), validate(createOrderSchema), createOrderHandler);
ordersRouter.post('/:id/items', requirePermission(Permission.ORDER_MANAGE), validate(addOrderItemsSchema), addOrderItemsHandler);
ordersRouter.post('/:id/fire-kot', requirePermission(Permission.ORDER_MANAGE), fireKotHandler);
ordersRouter.post(
  '/:id/items/:itemId/void',
  requirePermission(Permission.ORDER_MANAGE),
  validate(voidOrderItemSchema),
  attachOfficerApproval(Permission.ORDER_VOID),
  voidOrderItemHandler,
);
ordersRouter.post(
  '/:id/void',
  requirePermission(Permission.ORDER_MANAGE),
  validate(voidOrderSchema),
  attachOfficerApproval(Permission.ORDER_VOID),
  voidOrderHandler,
);
ordersRouter.patch('/:id/status', requirePermission(Permission.ORDER_MANAGE), validate(updateOrderStatusSchema), markOrderServedHandler);
ordersRouter.post('/:id/invoice', requirePermission(Permission.ORDER_MANAGE), generateInvoiceHandler);
ordersRouter.post(
  '/:id/discounts',
  requirePermission(Permission.DISCOUNT_APPLY),
  validate(applyDiscountSchema),
  attachOfficerApproval(Permission.DISCOUNT_APPROVE_OVERRIDE),
  applyDiscountHandler,
);
ordersRouter.delete('/:id/discounts/:discountId', requirePermission(Permission.DISCOUNT_APPLY), removeDiscountHandler);
ordersRouter.post('/:id/otp/request', requirePermission(Permission.ORDER_MANAGE), requestOrderOtpHandler);
ordersRouter.post('/:id/otp/verify', requirePermission(Permission.ORDER_MANAGE), validate(verifyOrderOtpSchema), verifyOrderOtpHandler);
