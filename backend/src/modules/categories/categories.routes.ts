import { Router } from 'express';
import { createCategorySchema, updateCategorySchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listCategoriesHandler, createCategoryHandler, updateCategoryHandler } from './categories.controller';

export const categoriesRouter = Router();

categoriesRouter.use(requireStaffAuth);

categoriesRouter.get('/', listCategoriesHandler);
categoriesRouter.post('/', requirePermission(Permission.PRODUCT_MANAGE), validate(createCategorySchema), createCategoryHandler);
categoriesRouter.patch('/:id', requirePermission(Permission.PRODUCT_MANAGE), validate(updateCategorySchema), updateCategoryHandler);
