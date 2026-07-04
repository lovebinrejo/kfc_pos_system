import { Router } from 'express';
import { createModifierGroupSchema, updateModifierGroupSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { listModifierGroupsHandler, createModifierGroupHandler, updateModifierGroupHandler } from './modifiers.controller';

export const modifiersRouter = Router();

modifiersRouter.use(requireStaffAuth);

modifiersRouter.get('/', listModifierGroupsHandler);
modifiersRouter.post('/', requirePermission(Permission.PRODUCT_MANAGE), validate(createModifierGroupSchema), createModifierGroupHandler);
modifiersRouter.patch('/:id', requirePermission(Permission.PRODUCT_MANAGE), validate(updateModifierGroupSchema), updateModifierGroupHandler);
