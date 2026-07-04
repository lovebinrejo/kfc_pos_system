import { Router } from 'express';
import { createSegmentSchema, updateSegmentSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listSegmentsHandler,
  getSegmentHandler,
  createSegmentHandler,
  updateSegmentHandler,
  deleteSegmentHandler,
  previewSegmentMembersHandler,
} from './segments.controller';

export const segmentsRouter = Router();

segmentsRouter.use(requireStaffAuth);

segmentsRouter.get('/', listSegmentsHandler);
segmentsRouter.get('/:id', getSegmentHandler);
segmentsRouter.get('/:id/preview', previewSegmentMembersHandler);
segmentsRouter.post('/', requirePermission(Permission.CAMPAIGN_MANAGE), validate(createSegmentSchema), createSegmentHandler);
segmentsRouter.patch('/:id', requirePermission(Permission.CAMPAIGN_MANAGE), validate(updateSegmentSchema), updateSegmentHandler);
segmentsRouter.delete('/:id', requirePermission(Permission.CAMPAIGN_MANAGE), deleteSegmentHandler);
