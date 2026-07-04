import { Router } from 'express';
import { createIngredientSchema, updateIngredientSchema, adjustStockSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listIngredientsHandler,
  listLowStockHandler,
  createIngredientHandler,
  updateIngredientHandler,
  adjustStockHandler,
} from './ingredients.controller';

export const ingredientsRouter = Router();

ingredientsRouter.use(requireStaffAuth);

ingredientsRouter.get('/', listIngredientsHandler);
ingredientsRouter.get('/low-stock', listLowStockHandler);
ingredientsRouter.post('/', requirePermission(Permission.INVENTORY_MANAGE), validate(createIngredientSchema), createIngredientHandler);
ingredientsRouter.patch('/:id', requirePermission(Permission.INVENTORY_MANAGE), validate(updateIngredientSchema), updateIngredientHandler);
ingredientsRouter.post('/:id/adjust', requirePermission(Permission.INVENTORY_MANAGE), validate(adjustStockSchema), adjustStockHandler);
