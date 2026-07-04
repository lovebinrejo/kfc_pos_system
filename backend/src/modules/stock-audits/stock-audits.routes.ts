import { Router } from 'express';
import { submitStockAuditCountsSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listAuditsHandler,
  getAuditHandler,
  startAuditHandler,
  submitCountsHandler,
  completeAuditHandler,
} from './stock-audits.controller';

export const stockAuditsRouter = Router();

stockAuditsRouter.use(requireStaffAuth, requirePermission(Permission.INVENTORY_MANAGE));

stockAuditsRouter.get('/', listAuditsHandler);
stockAuditsRouter.get('/:id', getAuditHandler);
stockAuditsRouter.post('/start', startAuditHandler);
stockAuditsRouter.post('/:id/counts', validate(submitStockAuditCountsSchema), submitCountsHandler);
stockAuditsRouter.post('/:id/complete', completeAuditHandler);
