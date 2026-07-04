import { Router } from 'express';
import { createCampaignSchema, updateCampaignSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listCampaignsHandler,
  getCampaignHandler,
  createCampaignHandler,
  updateCampaignHandler,
  deleteCampaignHandler,
  sendCampaignNowHandler,
} from './campaigns.controller';

export const campaignsRouter = Router();

campaignsRouter.use(requireStaffAuth);

campaignsRouter.get('/', listCampaignsHandler);
campaignsRouter.get('/:id', getCampaignHandler);
campaignsRouter.post('/', requirePermission(Permission.CAMPAIGN_MANAGE), validate(createCampaignSchema), createCampaignHandler);
campaignsRouter.patch('/:id', requirePermission(Permission.CAMPAIGN_MANAGE), validate(updateCampaignSchema), updateCampaignHandler);
campaignsRouter.delete('/:id', requirePermission(Permission.CAMPAIGN_MANAGE), deleteCampaignHandler);
campaignsRouter.post('/:id/send-now', requirePermission(Permission.CAMPAIGN_MANAGE), sendCampaignNowHandler);
