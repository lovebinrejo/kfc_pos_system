import { Router } from 'express';
import { createTerminalSchema, updateTerminalSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';

export const terminalsRouter = Router();

// Public — physical terminal needs to identify itself before cashier auth
terminalsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const terminals = await prisma.terminal.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true, branch: { select: { id: true, name: true } } },
      orderBy: { code: 'asc' },
    });
    res.json(terminals);
  }),
);

terminalsRouter.use(requireStaffAuth);

// List all (including inactive) for management UI
terminalsRouter.get(
  '/all',
  requirePermission(Permission.BRANCH_MANAGE),
  asyncHandler(async (_req, res) => {
    const terminals = await prisma.terminal.findMany({
      include: { branch: { select: { id: true, name: true } } },
      orderBy: [{ branch: { name: 'asc' } }, { code: 'asc' }],
    });
    res.json(terminals);
  }),
);

terminalsRouter.post(
  '/',
  requirePermission(Permission.BRANCH_MANAGE),
  validate(createTerminalSchema),
  asyncHandler(async (req, res) => {
    const { branchId, name, code } = req.body as import('@pos/shared').CreateTerminalInput;

    const existing = await prisma.terminal.findUnique({ where: { branchId_code: { branchId, code } } });
    if (existing) throw AppError.conflict('A terminal with this code already exists in that branch');

    const terminal = await prisma.terminal.create({
      data: { branchId, name, code },
      include: { branch: { select: { id: true, name: true } } },
    });
    res.status(201).json(terminal);
  }),
);

terminalsRouter.patch(
  '/:id',
  requirePermission(Permission.BRANCH_MANAGE),
  validate(updateTerminalSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const input = req.body as import('@pos/shared').UpdateTerminalInput;

    const terminal = await prisma.terminal.findUnique({ where: { id } });
    if (!terminal) throw AppError.notFound('Terminal not found');

    const updated = await prisma.terminal.update({
      where: { id },
      data: input,
      include: { branch: { select: { id: true, name: true } } },
    });
    res.json(updated);
  }),
);
