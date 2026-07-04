import { Router } from 'express';
import { Permission } from '@pos/shared';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listJournalEntriesHandler, exportJournalCsvHandler } from './accounting.controller';

export const accountingRouter = Router();

accountingRouter.use(requireStaffAuth, requirePermission(Permission.REPORTS_VIEW));

accountingRouter.get('/journal', listJournalEntriesHandler);
accountingRouter.get('/journal/export.csv', exportJournalCsvHandler);
