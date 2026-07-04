import crypto from 'node:crypto';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { compareSecret, hashSecret } from '../../common/utils/hash';
import {
  signStaffAccessToken,
  signStaffRefreshToken,
  signCustomerAccessToken,
  verifyStaffRefreshToken,
} from '../../common/utils/jwt';
import { requestOtp, verifyOtp } from '../otp/otp.service';
import type { OtpPurpose } from '@prisma/client';

async function loadUserWithPermissions(where: { email: string } | { employeeCode: string }) {
  return prisma.user.findUnique({
    where,
    include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
  });
}

function toPermissionCodes(user: NonNullable<Awaited<ReturnType<typeof loadUserWithPermissions>>>) {
  return user.role.rolePermissions.map((rp) => rp.permission.code);
}

async function issueStaffSession(user: NonNullable<Awaited<ReturnType<typeof loadUserWithPermissions>>>, terminalId?: string) {
  const permissions = toPermissionCodes(user);

  const accessToken = signStaffAccessToken({
    sub: user.id,
    branchId: user.branchId,
    roleId: user.roleId,
    roleName: user.role.name,
    permissions,
    terminalId,
  });

  const tokenId = crypto.randomUUID();
  const refreshToken = signStaffRefreshToken({ sub: user.id, tokenId });
  const tokenHash = await hashSecret(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: { id: tokenId, subjectType: 'STAFF', subjectId: user.id, tokenHash, expiresAt },
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      employeeCode: user.employeeCode,
      role: user.role.name,
      permissions,
      branchId: user.branchId,
    },
  };
}

export async function staffLogin(email: string, password: string) {
  const user = await loadUserWithPermissions({ email });
  if (!user || !user.isActive) throw AppError.unauthorized('Invalid email or password');

  const matches = await compareSecret(password, user.passwordHash);
  if (!matches) throw AppError.unauthorized('Invalid email or password');

  return issueStaffSession(user);
}

export async function staffPinLogin(employeeCode: string, pin: string, terminalId: string) {
  const user = await loadUserWithPermissions({ employeeCode });
  if (!user || !user.isActive || !user.pinCodeHash) throw AppError.unauthorized('Invalid employee code or PIN');

  const matches = await compareSecret(pin, user.pinCodeHash);
  if (!matches) throw AppError.unauthorized('Invalid employee code or PIN');

  const terminal = await prisma.terminal.findUnique({ where: { id: terminalId } });
  if (!terminal || !terminal.isActive) throw AppError.badRequest('Invalid or inactive terminal', 'TERMINAL_INVALID');

  return issueStaffSession(user, terminalId);
}

export async function refreshStaffSession(rawRefreshToken: string) {
  let claims;
  try {
    claims = verifyStaffRefreshToken(rawRefreshToken);
  } catch {
    throw AppError.unauthorized('Invalid or expired refresh token');
  }

  const stored = await prisma.refreshToken.findUnique({ where: { id: claims.tokenId } });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw AppError.unauthorized('Refresh token has been revoked or expired');
  }

  const matches = await compareSecret(rawRefreshToken, stored.tokenHash);
  if (!matches) throw AppError.unauthorized('Refresh token mismatch');

  const user = await prisma.user.findUnique({
    where: { id: stored.subjectId },
    include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
  });
  if (!user || !user.isActive) throw AppError.unauthorized('User no longer active');

  const session = await issueStaffSession(user);

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date(), replacedByToken: session.refreshToken },
  });

  return session;
}

export async function revokeStaffRefreshToken(rawRefreshToken: string) {
  try {
    const claims = verifyStaffRefreshToken(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: { id: claims.tokenId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } catch {
    // token already invalid/expired - nothing to revoke
  }
}

export async function customerOtpRequest(phone: string, purpose: OtpPurpose) {
  return requestOtp(phone, purpose);
}

export async function customerOtpVerify(phone: string, code: string, purpose: OtpPurpose) {
  await verifyOtp(phone, code, purpose);

  let customer = await prisma.customer.findUnique({ where: { phone } });
  if (!customer) {
    customer = await prisma.customer.create({ data: { phone, name: 'Guest' } });
  }

  const accessToken = signCustomerAccessToken({ sub: customer.id, phone: customer.phone });
  return { accessToken, customer };
}
