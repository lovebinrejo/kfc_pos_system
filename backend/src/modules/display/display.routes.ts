import { Router } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { prisma } from '../../common/prisma';

export const displayRouter = Router();

// Public — shows only order numbers and status, no PII.
// Intended for a TV/display screen in the restaurant.
displayRouter.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const branchId = req.query['branchId'] as string | undefined;
    if (!branchId) {
      res.status(400).json({ error: 'branchId query param is required' });
      return;
    }

    const orders = await prisma.order.findMany({
      where: { branchId, status: { in: ['IN_KITCHEN', 'READY'] } },
      select: { id: true, orderNumber: true, status: true, type: true, table: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    });

    res.json(orders);
  }),
);
