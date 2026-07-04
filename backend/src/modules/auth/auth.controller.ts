import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { isProduction } from '../../config/env';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import * as authService from './auth.service';

const REFRESH_COOKIE = 'staffRefreshToken';
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/api/auth/staff',
};

function respondWithStaffSession(res: Response, session: Awaited<ReturnType<typeof authService.staffLogin>>) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, REFRESH_COOKIE_OPTIONS);
  res.json({ accessToken: session.accessToken, user: session.user });
}

export const staffLoginHandler = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const session = await authService.staffLogin(email, password);
  respondWithStaffSession(res, session);
});

export const staffPinLoginHandler = asyncHandler(async (req: Request, res: Response) => {
  const { employeeCode, pin, terminalId } = req.body;
  const session = await authService.staffPinLogin(employeeCode, pin, terminalId);
  respondWithStaffSession(res, session);
});

export const staffRefreshHandler = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing refresh token' } });
  const session = await authService.refreshStaffSession(token);
  respondWithStaffSession(res, session);
});

export const staffLogoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) await authService.revokeStaffRefreshToken(token);
  res.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_OPTIONS.path });
  res.status(204).send();
});

export const staffMeHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  const user = await prisma.user.findUnique({ where: { id: req.staff.sub }, include: { role: true } });
  if (!user) throw AppError.unauthorized();

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    employeeCode: user.employeeCode,
    role: user.role.name,
    permissions: req.staff.permissions,
    branchId: user.branchId,
  });
});

export const customerOtpRequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const { phone, purpose } = req.body;
  const result = await authService.customerOtpRequest(phone, purpose);
  res.json(result);
});

export const customerOtpVerifyHandler = asyncHandler(async (req: Request, res: Response) => {
  const { phone, code, purpose } = req.body;
  const result = await authService.customerOtpVerify(phone, code, purpose);
  res.json(result);
});
