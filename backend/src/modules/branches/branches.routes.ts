import { Router } from 'express';
import { createBranchSchema, updateBranchSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listBranchesHandler,
  listMyBranchesHandler,
  createBranchHandler,
  updateBranchHandler,
  getBranchSummaryHandler,
} from './branches.controller';

export const branchesRouter = Router();

branchesRouter.use(requireStaffAuth);

branchesRouter.get('/', listBranchesHandler);
branchesRouter.get('/mine', listMyBranchesHandler);
branchesRouter.get('/summary', requirePermission(Permission.BRANCH_MANAGE), getBranchSummaryHandler);
branchesRouter.post('/', requirePermission(Permission.BRANCH_MANAGE), validate(createBranchSchema), createBranchHandler);
branchesRouter.patch('/:id', requirePermission(Permission.BRANCH_MANAGE), validate(updateBranchSchema), updateBranchHandler);
