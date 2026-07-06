import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { verifyCustomerAccessToken, verifyStaffAccessToken } from '../utils/jwt';
import { canAccessBranch } from '../../modules/branches/branches.service';

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim();
}

/**
 * A staff member with multi-branch access can request a request-scoped switch away
 * from their JWT's home branch via the `x-branch-id` header (set by the frontend's
 * branch switcher). Every downstream module reads `req.staff.branchId` directly, so
 * overriding it here — once, right after auth — is all that's needed to make every
 * existing branch-scoped list/report screen respect the switch with no per-module change.
 */
export async function requireStaffAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) return next(AppError.unauthorized('Missing staff access token'));

  try {
    req.staff = verifyStaffAccessToken(token);
  } catch {
    return next(AppError.unauthorized('Invalid or expired staff access token'));
  }

  try {
    const requestedBranchId = req.headers['x-branch-id'];
    if (typeof requestedBranchId === 'string' && requestedBranchId !== req.staff.branchId) {
      const allowed = await canAccessBranch(req.staff, requestedBranchId);
      if (!allowed) return next(AppError.forbidden('You do not have access to this branch', 'BRANCH_ACCESS_DENIED'));
      req.staff.branchId = requestedBranchId;
    }
    next();
  } catch (err) {
    next(err);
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
