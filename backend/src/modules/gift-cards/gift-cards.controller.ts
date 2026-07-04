import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as giftCardsService from './gift-cards.service';

export const listGiftCardsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await giftCardsService.listGiftCards());
});

export const getGiftCardByCodeHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await giftCardsService.getGiftCardByCode(req.params.code));
});

export const issueGiftCardHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.status(201).json(await giftCardsService.issueGiftCard(req.staff.sub, req.body));
});

export const reloadGiftCardHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await giftCardsService.reloadGiftCard(req.params.id, req.body));
});
