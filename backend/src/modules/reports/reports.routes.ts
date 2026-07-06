import { Router } from 'express';
import { Permission } from '@pos/shared';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  getSalesReportHandler,
  getTaxReportHandler,
  getInventoryReportHandler,
  getPurchasesReportHandler,
  getStockAuditVarianceReportHandler,
  getGiftCardLiabilityReportHandler,
  getExpenseReportHandler,
  getLoyaltyReportHandler,
} from './reports.controller';

export const reportsRouter = Router();
reportsRouter.use(requireStaffAuth, requirePermission(Permission.REPORTS_VIEW));

reportsRouter.get('/sales', getSalesReportHandler);
reportsRouter.get('/tax', getTaxReportHandler);
reportsRouter.get('/inventory', getInventoryReportHandler);
reportsRouter.get('/purchases', getPurchasesReportHandler);
reportsRouter.get('/stock-audit-variance', getStockAuditVarianceReportHandler);
reportsRouter.get('/gift-card-liability', getGiftCardLiabilityReportHandler);
reportsRouter.get('/expenses', getExpenseReportHandler);
reportsRouter.get('/loyalty', getLoyaltyReportHandler);
