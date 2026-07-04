import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';

export interface StaffAccessClaims {
  sub: string;
  branchId: string;
  roleId: string;
  roleName: string;
  permissions: string[];
  terminalId?: string;
}

export interface StaffRefreshClaims {
  sub: string;
  tokenId: string;
}

export interface CustomerAccessClaims {
  sub: string;
  phone: string;
}

const accessOptions: SignOptions = { expiresIn: env.JWT_ACCESS_TTL as SignOptions['expiresIn'] };
const refreshOptions: SignOptions = { expiresIn: env.JWT_REFRESH_TTL as SignOptions['expiresIn'] };

export function signStaffAccessToken(claims: StaffAccessClaims): string {
  return jwt.sign(claims, env.JWT_STAFF_ACCESS_SECRET, accessOptions);
}

export function verifyStaffAccessToken(token: string): StaffAccessClaims {
  return jwt.verify(token, env.JWT_STAFF_ACCESS_SECRET) as StaffAccessClaims;
}

export function signStaffRefreshToken(claims: StaffRefreshClaims): string {
  return jwt.sign(claims, env.JWT_STAFF_REFRESH_SECRET, refreshOptions);
}

export function verifyStaffRefreshToken(token: string): StaffRefreshClaims {
  return jwt.verify(token, env.JWT_STAFF_REFRESH_SECRET) as StaffRefreshClaims;
}

export function signCustomerAccessToken(claims: CustomerAccessClaims): string {
  return jwt.sign(claims, env.JWT_CUSTOMER_SECRET, accessOptions);
}

export function verifyCustomerAccessToken(token: string): CustomerAccessClaims {
  return jwt.verify(token, env.JWT_CUSTOMER_SECRET) as CustomerAccessClaims;
}
