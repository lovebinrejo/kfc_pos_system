import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as productsService from './products.service';
import * as ingredientsService from '../ingredients/ingredients.service';

export const listProductsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await productsService.listProducts());
});

export const createProductHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await productsService.createProduct(req.body));
});

export const updateProductHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await productsService.updateProduct(req.params.id, req.body));
});

export const regenerateBarcodeHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await productsService.regenerateBarcode(req.params.id));
});

export const getProductByBarcodeHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await productsService.getProductByBarcode(req.params.code));
});

export const getRecipeHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ingredientsService.getRecipe(req.params.id));
});

export const setRecipeHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await ingredientsService.setRecipe(req.params.id, req.body));
});
