import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { verifyCustomerAccessToken, verifyStaffAccessToken } from '../utils/jwt';

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim();
}

export function requireStaffAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) return next(AppError.unauthorized('Missing staff access token'));

  try {
    req.staff = verifyStaffAccessToken(token);
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired staff access token'));
  }
}

export function requireCustomerAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) return next(AppError.unauthorized('Missing customer access token'));

  try {
    req.customer = verifyCustomerAccessToken(token);
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired customer access token'));
  }
}
