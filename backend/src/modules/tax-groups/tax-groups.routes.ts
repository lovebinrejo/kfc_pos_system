import { Router } from 'express';
import { createTaxGroupSchema, updateTaxGroupSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listTaxGroupsHandler, createTaxGroupHandler, updateTaxGroupHandler } from './tax-groups.controller';

export const taxGroupsRouter = Router();

taxGroupsRouter.use(requireStaffAuth);

taxGroupsRouter.get('/', listTaxGroupsHandler);
taxGroupsRouter.post('/', requirePermission(Permission.PRODUCT_MANAGE), validate(createTaxGroupSchema), createTaxGroupHandler);
taxGroupsRouter.patch('/:id', requirePermission(Permission.PRODUCT_MANAGE), validate(updateTaxGroupSchema), updateTaxGroupHandler);
