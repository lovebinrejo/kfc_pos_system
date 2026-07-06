import { Router } from 'express';
import { createUserSchema, updateUserSchema, grantBranchAccessSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listUsersHandler,
  createUserHandler,
  updateUserHandler,
  listRolesHandler,
  listBranchAccessHandler,
  grantBranchAccessHandler,
  revokeBranchAccessHandler,
} from './users.controller';

export const usersRouter = Router();

usersRouter.use(requireStaffAuth);

usersRouter.get('/', requirePermission(Permission.USER_MANAGE), listUsersHandler);
usersRouter.post('/', requirePermission(Permission.USER_MANAGE), validate(createUserSchema), createUserHandler);
usersRouter.patch('/:id', requirePermission(Permission.USER_MANAGE), validate(updateUserSchema), updateUserHandler);
usersRouter.get('/roles', requirePermission(Permission.USER_MANAGE), listRolesHandler);
usersRouter.get('/:id/branch-access', requirePermission(Permission.BRANCH_MANAGE), listBranchAccessHandler);
usersRouter.post('/:id/branch-access', requirePermission(Permission.BRANCH_MANAGE), validate(grantBranchAccessSchema), grantBranchAccessHandler);
usersRouter.delete('/:id/branch-access/:branchId', requirePermission(Permission.BRANCH_MANAGE), revokeBranchAccessHandler);
