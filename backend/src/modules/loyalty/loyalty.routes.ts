import { Router } from 'express';
import { createLoyaltyTierSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listTiersHandler, createTierHandler } from './loyalty.controller';

export const loyaltyRouter = Router();

loyaltyRouter.use(requireStaffAuth);

loyaltyRouter.get('/tiers', listTiersHandler);
loyaltyRouter.post('/tiers', requirePermission(Permission.DISCOUNT_MANAGE), validate(createLoyaltyTierSchema), createTierHandler);
