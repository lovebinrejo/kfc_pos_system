import { Router } from 'express';
import { createProductSchema, updateProductSchema, setRecipeSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listProductsHandler,
  createProductHandler,
  updateProductHandler,
  regenerateBarcodeHandler,
  getProductByBarcodeHandler,
  getRecipeHandler,
  setRecipeHandler,
} from './products.controller';

export const productsRouter = Router();

productsRouter.use(requireStaffAuth);

productsRouter.get('/', listProductsHandler);
productsRouter.get('/by-barcode/:code', getProductByBarcodeHandler);
productsRouter.post('/', requirePermission(Permission.PRODUCT_MANAGE), validate(createProductSchema), createProductHandler);
productsRouter.patch('/:id', requirePermission(Permission.PRODUCT_MANAGE), validate(updateProductSchema), updateProductHandler);
productsRouter.post('/:id/regenerate-barcode', requirePermission(Permission.PRODUCT_MANAGE), regenerateBarcodeHandler);
productsRouter.get('/:id/recipe', requirePermission(Permission.INVENTORY_MANAGE), getRecipeHandler);
productsRouter.post('/:id/recipe', requirePermission(Permission.INVENTORY_MANAGE), validate(setRecipeSchema), setRecipeHandler);
