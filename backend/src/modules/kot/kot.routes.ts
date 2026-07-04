import { Router } from 'express';
import { updateKotStatusSchema, updateKotItemStatusSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listKotQueueHandler, updateKotStatusHandler, updateKotItemStatusHandler } from './kot.controller';

export const kotRouter = Router();

kotRouter.use(requireStaffAuth, requirePermission(Permission.KDS_ACCESS));

kotRouter.get('/queue', listKotQueueHandler);
kotRouter.patch('/:id/status', validate(updateKotStatusSchema), updateKotStatusHandler);
kotRouter.patch('/items/:id/status', validate(updateKotItemStatusSchema), updateKotItemStatusHandler);
