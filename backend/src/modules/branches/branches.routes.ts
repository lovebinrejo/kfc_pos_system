import { Router } from 'express';
import { prisma } from '../../common/prisma';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';

export const branchesRouter = Router();

// Read-only lookup for now (full Branch CRUD + switcher UI lands in the multi-branch phase).
branchesRouter.get(
  '/',
  requireStaffAuth,
  asyncHandler(async (_req, res) => {
    const branches = await prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    res.json(branches);
  }),
);
