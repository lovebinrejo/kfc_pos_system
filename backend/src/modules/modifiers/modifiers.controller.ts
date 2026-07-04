import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as modifiersService from './modifiers.service';

export const listModifierGroupsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await modifiersService.listModifierGroups());
});

export const createModifierGroupHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await modifiersService.createModifierGroup(req.body));
});

export const updateModifierGroupHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await modifiersService.updateModifierGroup(req.params.id, req.body));
});
