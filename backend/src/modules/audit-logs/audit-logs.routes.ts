import { Router } from 'express';
import { Permission } from '@pos/shared';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listAuditLogsHandler } from './audit-logs.controller';

export const auditLogsRouter = Router();
auditLogsRouter.use(requireStaffAuth, requirePermission(Permission.REPORTS_VIEW));
auditLogsRouter.get('/', listAuditLogsHandler);
