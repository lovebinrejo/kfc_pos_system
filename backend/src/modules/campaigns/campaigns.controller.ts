import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as campaignsService from './campaigns.service';

export const listCampaignsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await campaignsService.listCampaigns());
});

export const getCampaignHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await campaignsService.getCampaign(req.params.id));
});

export const createCampaignHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.status(201).json(await campaignsService.createCampaign(req.body, req.staff.sub));
});

export const updateCampaignHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await campaignsService.updateCampaign(req.params.id, req.body));
});

export const deleteCampaignHandler = asyncHandler(async (req: Request, res: Response) => {
  await campaignsService.deleteCampaign(req.params.id);
  res.status(204).send();
});

export const sendCampaignNowHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await campaignsService.sendCampaignNow(req.params.id));
});
