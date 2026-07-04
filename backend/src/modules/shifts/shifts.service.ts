import { Prisma } from '@prisma/client';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import type { CloseShiftInput, CreateCashMovementInput, OpenShiftInput } from '@pos/shared';

const CASH_IN_TYPES = new Set(['CASH_IN', 'SALE_CASH']);
const CASH_OUT_TYPES = new Set(['CASH_OUT', 'PETTY_EXPENSE', 'REFUND_CASH']);
const VARIANCE_APPROVAL_THRESHOLD = 2;

const shiftInclude = {
  terminal: true,
  cashier: { select: { id: true, name: true, employeeCode: true } },
  cashMovements: { orderBy: { createdAt: 'asc' } as const },
} satisfies Prisma.ShiftInclude;

export function getOpenShiftForTerminal(terminalId: string) {
  return prisma.shift.findFirst({ where: { terminalId, status: 'OPEN' }, include: shiftInclude });
}

export function getShift(id: string) {
  return prisma.shift.findUnique({ where: { id }, include: shiftInclude });
}

export async function openShift(userId: string, input: OpenShiftInput) {
  const terminal = await prisma.terminal.findUnique({ where: { id: input.terminalId } });
  if (!terminal || !terminal.isActive) throw AppError.badRequest('Invalid or inactive terminal', 'TERMINAL_INVALID');

  const existingOpen = await prisma.shift.findFirst({ where: { terminalId: input.terminalId, status: 'OPEN' } });
  if (existingOpen) throw AppError.conflict('This terminal already has an open shift');

  return prisma.shift.create({
    data: { terminalId: input.terminalId, cashierId: userId, openingCash: input.openingCash },
    include: shiftInclude,
  });
}

function computeExpectedCash(openingCash: Prisma.Decimal, movements: { type: string; amount: Prisma.Decimal }[]) {
  return movements.reduce((total, m) => {
    if (CASH_IN_TYPES.has(m.type)) return total.add(m.amount);
    if (CASH_OUT_TYPES.has(m.type)) return total.sub(m.amount);
    return total;
  }, openingCash);
}

export async function closeShift(id: string, input: CloseShiftInput, officerApproval?: { userId: string }) {
  const shift = await prisma.shift.findUnique({ where: { id }, include: { cashMovements: true } });
  if (!shift) throw AppError.notFound('Shift not found');
  if (shift.status !== 'OPEN') throw AppError.badRequest('Shift is already closed', 'SHIFT_ALREADY_CLOSED');

  const closingCashExpected = computeExpectedCash(shift.openingCash, shift.cashMovements);
  const closingCashCounted = new Prisma.Decimal(input.closingCashCounted);
  const variance = closingCashCounted.sub(closingCashExpected);

  if (variance.abs().greaterThan(VARIANCE_APPROVAL_THRESHOLD) && !officerApproval) {
    throw AppError.forbidden(
      `Cash variance of ${variance.toFixed(2)} exceeds the auto-approve threshold; an officer must co-sign to close this shift`,
      'OFFICER_APPROVAL_REQUIRED',
    );
  }

  return prisma.shift.update({
    where: { id },
    data: {
      status: 'CLOSED',
      closedAt: new Date(),
      closingCashExpected,
      closingCashCounted,
      variance,
      closingApprovedByUserId: officerApproval?.userId,
    },
    include: shiftInclude,
  });
}

export async function createCashMovement(shiftId: string, userId: string, input: CreateCashMovementInput) {
  const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
  if (!shift) throw AppError.notFound('Shift not found');
  if (shift.status !== 'OPEN') throw AppError.badRequest('Shift is not open', 'SHIFT_NOT_OPEN');

  return prisma.cashMovement.create({
    data: { shiftId, type: input.type, amount: input.amount, reason: input.reason, createdByUserId: userId },
  });
}
