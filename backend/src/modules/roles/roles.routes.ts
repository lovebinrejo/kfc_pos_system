import { Router } from 'express';
import { createRoleSchema, updateRoleSchema, setRolePermissionsSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { listRoles, listPermissions, createRole, updateRole, setRolePermissions } from './roles.service';

export const rolesRouter = Router();

rolesRouter.use(requireStaffAuth);
rolesRouter.use(requirePermission(Permission.USER_MANAGE));

rolesRouter.get('/', asyncHandler(async (_req, res) => {
  res.json(await listRoles());
}));

rolesRouter.get('/permissions', asyncHandler(async (_req, res) => {
  res.json(await listPermissions());
}));

rolesRouter.post('/', validate(createRoleSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await createRole(req.body));
}));

rolesRouter.patch('/:id', validate(updateRoleSchema), asyncHandler(async (req, res) => {
  res.json(await updateRole(req.params.id, req.body));
}));

rolesRouter.put('/:id/permissions', validate(setRolePermissionsSchema), asyncHandler(async (req, res) => {
  res.json(await setRolePermissions(req.params.id, req.body));
}));
