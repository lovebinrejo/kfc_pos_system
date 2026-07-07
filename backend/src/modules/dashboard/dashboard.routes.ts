import { Router } from 'express';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { prisma } from '../../common/prisma';
import { Permission } from '@pos/shared';
import { Prisma } from '@prisma/client';

export const dashboardRouter = Router();

dashboardRouter.use(requireStaffAuth);

dashboardRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const branchId = req.staff!.branchId;
    const permissions = new Set(req.staff!.permissions);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const canViewRevenue = permissions.has(Permission.REPORTS_VIEW);
    const canViewInventory = permissions.has(Permission.INVENTORY_MANAGE);

    const [pendingKotCount, ordersInProgress, openShiftCount] = await Promise.all([
      prisma.kOT.count({ where: { order: { branchId }, status: { notIn: ['READY', 'SERVED'] } } }),
      prisma.order.count({ where: { branchId, status: 'IN_KITCHEN' } }),
      prisma.shift.count({ where: { terminal: { branchId }, status: 'OPEN' } }),
    ]);

    let revenueToday: number | null = null;
    let ordersToday: number | null = null;
    if (canViewRevenue) {
      const todayInvoices = await prisma.invoice.findMany({
        where: { order: { branchId }, status: { not: 'CANCELLED' }, issuedAt: { gte: todayStart } },
        select: { grandTotal: true },
      });
      ordersToday = todayInvoices.length;
      revenueToday = todayInvoices.reduce((s: number, inv: { grandTotal: Prisma.Decimal }) => s + inv.grandTotal.toNumber(), 0);
    }

    let lowStockCount: number | null = null;
    if (canViewInventory) {
      const ingredients = await prisma.ingredient.findMany({
        where: { branchId, isActive: true },
        select: { currentStock: true, reorderLevel: true },
      });
      lowStockCount = ingredients.filter((i: { currentStock: Prisma.Decimal; reorderLevel: Prisma.Decimal }) =>
        i.currentStock.lte(i.reorderLevel),
      ).length;
    }

    res.json({
      today: { revenueTotal: revenueToday, orderCount: ordersToday },
      live: { pendingKotCount, ordersInProgress, openShiftCount },
      inventory: { lowStockCount },
    });
  }),
);
