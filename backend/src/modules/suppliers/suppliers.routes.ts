import { Router } from 'express';
import { createSupplierSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listSuppliersHandler, createSupplierHandler } from './suppliers.controller';

export const suppliersRouter = Router();

suppliersRouter.use(requireStaffAuth);

suppliersRouter.get('/', listSuppliersHandler);
suppliersRouter.post('/', requirePermission(Permission.INVENTORY_MANAGE), validate(createSupplierSchema), createSupplierHandler);
