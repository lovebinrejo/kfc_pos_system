import { Router } from 'express';
import { createExpenseCategorySchema, createExpenseSchema, rejectExpenseSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import {
  listExpenseCategoriesHandler,
  createExpenseCategoryHandler,
  listExpensesHandler,
  getExpenseHandler,
  createExpenseHandler,
  approveExpenseHandler,
  rejectExpenseHandler,
} from './expenses.controller';

export const expenseCategoriesRouter = Router();
expenseCategoriesRouter.use(requireStaffAuth, requirePermission(Permission.EXPENSE_MANAGE));
expenseCategoriesRouter.get('/', listExpenseCategoriesHandler);
expenseCategoriesRouter.post('/', validate(createExpenseCategorySchema), createExpenseCategoryHandler);

export const expensesRouter = Router();
expensesRouter.use(requireStaffAuth, requirePermission(Permission.EXPENSE_MANAGE));
expensesRouter.get('/', listExpensesHandler);
expensesRouter.get('/:id', getExpenseHandler);
expensesRouter.post('/', validate(createExpenseSchema), createExpenseHandler);
expensesRouter.post('/:id/approve', approveExpenseHandler);
expensesRouter.post('/:id/reject', validate(rejectExpenseSchema), rejectExpenseHandler);
