import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as expensesService from './expenses.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listExpenseCategoriesHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await expensesService.listExpenseCategories());
});

export const createExpenseCategoryHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await expensesService.createExpenseCategory(req.body));
});

export const listExpensesHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await expensesService.listExpenses(staff.branchId));
});

export const getExpenseHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await expensesService.getExpense(req.params.id));
});

export const createExpenseHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await expensesService.createExpense(staff.branchId, staff.sub, req.body));
});

export const approveExpenseHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await expensesService.approveExpense(req.params.id, staff.sub));
});

export const rejectExpenseHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await expensesService.rejectExpense(req.params.id));
});
