import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { AppError } from '../errors/AppError';
import { compareSecret } from '../utils/hash';

const officerCredentialSchema = z.object({
  employeeCode: z.string().min(1),
  pin: z.string().min(4).max(8),
});

declare global {
  namespace Express {
    interface Request {
      officerApproval?: { userId: string };
    }
  }
}

/**
 * Sensitive actions (void, discount override, shift variance close, refunds) carry an
 * optional `officerCredential` in the body. If present it must be valid and the
 * credential-holder must have `requiredPermission`, otherwise the request is rejected.
 * If absent, `req.officerApproval` stays undefined and the service layer decides
 * whether approval was actually required for this specific action.
 */
export function attachOfficerApproval(requiredPermission: string) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const raw = req.body?.officerCredential;
    if (!raw) return next();

    const parsed = officerCredentialSchema.safeParse(raw);
    if (!parsed.success) return next(AppError.badRequest('Invalid officer credential payload'));

    const user = await prisma.user.findUnique({
      where: { employeeCode: parsed.data.employeeCode },
      include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
    });

    if (!user || !user.isActive || !user.pinCodeHash) {
      return next(AppError.forbidden('Officer credential not recognized'));
    }

    const pinMatches = await compareSecret(parsed.data.pin, user.pinCodeHash);
    if (!pinMatches) return next(AppError.forbidden('Officer credential not recognized'));

    const permissionCodes = user.role.rolePermissions.map((rp) => rp.permission.code);
    if (!permissionCodes.includes(requiredPermission)) {
      return next(AppError.forbidden(`Officer lacks required permission: ${requiredPermission}`));
    }

    req.officerApproval = { userId: user.id };
    next();
  };
}
