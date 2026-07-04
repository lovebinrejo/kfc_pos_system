import { Router } from 'express';
import { createDiscountSchema, updateDiscountSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listDiscountsHandler, createDiscountHandler, updateDiscountHandler } from './discounts.controller';

export const discountsRouter = Router();

discountsRouter.use(requireStaffAuth);

discountsRouter.get('/', listDiscountsHandler);
discountsRouter.post('/', requirePermission(Permission.DISCOUNT_MANAGE), validate(createDiscountSchema), createDiscountHandler);
discountsRouter.patch('/:id', requirePermission(Permission.DISCOUNT_MANAGE), validate(updateDiscountSchema), updateDiscountHandler);
