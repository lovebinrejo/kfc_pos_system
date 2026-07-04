import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.staff) return next(AppError.unauthorized());

    const granted = new Set(req.staff.permissions);
    const hasAll = permissions.every((p) => granted.has(p));
    if (!hasAll) {
      return next(AppError.forbidden(`Missing required permission(s): ${permissions.join(', ')}`));
    }
    next();
  };
}
