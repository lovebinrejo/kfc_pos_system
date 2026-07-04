import crypto from 'node:crypto';
import { prisma } from '../../common/prisma';
import { AppError } from '../../common/errors/AppError';
import { hashSecret, compareSecret } from '../../common/utils/hash';
import { smsProvider } from '../../common/adapters/sms';
import type { OtpPurpose } from '@prisma/client';

const OTP_TTL_MINUTES = 5;
const MAX_ATTEMPTS = 5;

function generateCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export async function requestOtp(phone: string, purpose: OtpPurpose, orderId?: string) {
  const code = generateCode();
  const codeHash = await hashSecret(code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.otpVerification.create({
    data: { phone, purpose, codeHash, expiresAt, orderId },
  });

  await smsProvider.sendOtp(phone, code);

  return { expiresAt, devOtp: process.env.NODE_ENV !== 'production' ? code : undefined };
}

export async function verifyOtp(phone: string, code: string, purpose: OtpPurpose, orderId?: string) {
  const record = await prisma.otpVerification.findFirst({
    where: { phone, purpose, verifiedAt: null, ...(orderId ? { orderId } : {}) },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) throw AppError.badRequest('No pending OTP for this phone number', 'OTP_NOT_FOUND');
  if (record.expiresAt < new Date()) throw AppError.badRequest('OTP has expired', 'OTP_EXPIRED');
  if (record.attempts >= MAX_ATTEMPTS) throw AppError.badRequest('Too many attempts, request a new OTP', 'OTP_LOCKED');

  const matches = await compareSecret(code, record.codeHash);
  if (!matches) {
    await prisma.otpVerification.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
    throw AppError.badRequest('Incorrect OTP', 'OTP_INCORRECT');
  }

  await prisma.otpVerification.update({ where: { id: record.id }, data: { verifiedAt: new Date() } });
  return record;
}
