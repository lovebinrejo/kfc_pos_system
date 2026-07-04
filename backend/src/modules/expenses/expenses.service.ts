import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { createCashMovement } from '../shifts/shifts.service';
import { postJournalEntry } from '../accounting/accounting.service';
import type { CreateExpenseCategoryInput, CreateExpenseInput } from '@pos/shared';

const EXPENSE_ACCOUNT = '5000-OPERATING-EXPENSES';
const CASH_ACCOUNT = '1000-CASH';
const ACCOUNTS_PAYABLE_ACCOUNT = '2000-ACCOUNTS-PAYABLE';

const expenseInclude = {
  category: true,
  cashMovement: true,
  createdBy: { select: { id: true, name: true, employeeCode: true } },
  approvedBy: { select: { id: true, name: true, employeeCode: true } },
} as const;

export function listExpenseCategories() {
  return prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } });
}

export function createExpenseCategory(input: CreateExpenseCategoryInput) {
  return prisma.expenseCategory.create({ data: { name: input.name } });
}

export function listExpenses(branchId: string) {
  return prisma.expense.findMany({ where: { branchId }, include: expenseInclude, orderBy: { createdAt: 'desc' } });
}

export async function getExpense(id: string) {
  const expense = await prisma.expense.findUnique({ where: { id }, include: expenseInclude });
  if (!expense) throw AppError.notFound('Expense not found');
  return expense;
}

export async function createExpense(branchId: string, userId: string, input: CreateExpenseInput) {
  const category = await prisma.expenseCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) throw AppError.notFound('Expense category not found');

  let cashMovementId: string | undefined;
  if (input.paidFromTill) {
    if (!input.shiftId) throw AppError.badRequest('shiftId is required when paying an expense from the till', 'SHIFT_REQUIRED');
    const movement = await createCashMovement(input.shiftId, userId, {
      type: 'PETTY_EXPENSE',
      amount: input.amount,
      reason: input.description ?? `${category.name} expense`,
    });
    cashMovementId = movement.id;
  }

  return prisma.expense.create({
    data: {
      branchId,
      categoryId: input.categoryId,
      amount: input.amount,
      vendor: input.vendor,
      description: input.description,
      cashMovementId,
      createdByUserId: userId,
    },
    include: expenseInclude,
  });
}

export async function approveExpense(id: string, userId: string) {
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense) throw AppError.notFound('Expense not found');
  if (expense.status !== 'PENDING') throw AppError.conflict('Only pending expenses can be approved');

  const updated = await prisma.expense.update({
    where: { id },
    data: { status: 'APPROVED', approvedByUserId: userId },
    include: expenseInclude,
  });

  await postJournalEntry(expense.branchId, 'EXPENSE', expense.id, `${updated.category.name} expense${expense.vendor ? ` — ${expense.vendor}` : ''}`, [
    { accountCode: EXPENSE_ACCOUNT, debit: expense.amount.toNumber(), credit: 0 },
    { accountCode: expense.cashMovementId ? CASH_ACCOUNT : ACCOUNTS_PAYABLE_ACCOUNT, debit: 0, credit: expense.amount.toNumber() },
  ]);

  return updated;
}

export async function rejectExpense(id: string) {
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense) throw AppError.notFound('Expense not found');
  if (expense.status !== 'PENDING') throw AppError.conflict('Only pending expenses can be rejected');

  return prisma.expense.update({ where: { id }, data: { status: 'REJECTED' }, include: expenseInclude });
}
