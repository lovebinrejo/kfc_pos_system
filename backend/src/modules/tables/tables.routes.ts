import { Router } from 'express';
import { createDiningZoneSchema, createTableSchema, updateTableStatusSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listZonesHandler,
  createZoneHandler,
  listTablesHandler,
  createTableHandler,
  updateTableStatusHandler,
} from './tables.controller';

export const tablesRouter = Router();

tablesRouter.use(requireStaffAuth);

tablesRouter.get('/zones', listZonesHandler);
tablesRouter.post('/zones', requirePermission(Permission.PRODUCT_MANAGE), validate(createDiningZoneSchema), createZoneHandler);

tablesRouter.get('/', listTablesHandler);
tablesRouter.post('/', requirePermission(Permission.PRODUCT_MANAGE), validate(createTableSchema), createTableHandler);
tablesRouter.patch('/:id/status', validate(updateTableStatusSchema), updateTableStatusHandler);
