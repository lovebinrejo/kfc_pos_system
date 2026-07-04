import { Router } from 'express';
import { prisma } from '../../common/prisma';
import { asyncHandler } from '../../common/middleware/error.middleware';

export const terminalsRouter = Router();

// Public on purpose: a physical POS terminal needs to list itself before a cashier
// has authenticated (PIN login flow). Only non-sensitive identifiers are returned.
terminalsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const terminals = await prisma.terminal.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true, branch: { select: { name: true } } },
      orderBy: { code: 'asc' },
    });
    res.json(terminals);
  }),
);
