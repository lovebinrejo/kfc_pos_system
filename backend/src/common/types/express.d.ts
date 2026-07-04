import type { StaffAccessClaims, CustomerAccessClaims } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      staff?: StaffAccessClaims;
      customer?: CustomerAccessClaims;
    }
  }
}

export {};
