import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as suppliersService from './suppliers.service';

export const listSuppliersHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await suppliersService.listSuppliers());
});

export const createSupplierHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await suppliersService.createSupplier(req.body));
});
