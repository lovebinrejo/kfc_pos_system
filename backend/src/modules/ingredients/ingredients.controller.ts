import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as ingredientsService from './ingredients.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listIngredientsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ingredientsService.listIngredients(requireStaff(req).branchId));
});

export const listLowStockHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ingredientsService.listLowStock(requireStaff(req).branchId));
});

export const createIngredientHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await ingredientsService.createIngredient(requireStaff(req).branchId, req.body));
});

export const updateIngredientHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ingredientsService.updateIngredient(req.params.id, req.body));
});

export const adjustStockHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await ingredientsService.adjustStock(req.params.id, staff.sub, req.body));
});
