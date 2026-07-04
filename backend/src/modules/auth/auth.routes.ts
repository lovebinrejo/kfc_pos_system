import { Router } from 'express';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import {
  staffLoginSchema,
  staffPinLoginSchema,
  customerOtpRequestSchema,
  customerOtpVerifySchema,
} from '@pos/shared';
import {
  staffLoginHandler,
  staffPinLoginHandler,
  staffRefreshHandler,
  staffLogoutHandler,
  staffMeHandler,
  customerOtpRequestHandler,
  customerOtpVerifyHandler,
} from './auth.controller';

export const authRouter = Router();

authRouter.post('/staff/login', validate(staffLoginSchema), staffLoginHandler);
authRouter.post('/staff/pin-login', validate(staffPinLoginSchema), staffPinLoginHandler);
authRouter.post('/staff/refresh', staffRefreshHandler);
authRouter.post('/staff/logout', staffLogoutHandler);
authRouter.get('/staff/me', requireStaffAuth, staffMeHandler);

authRouter.post('/customer/otp/request', validate(customerOtpRequestSchema), customerOtpRequestHandler);
authRouter.post('/customer/otp/verify', validate(customerOtpVerifySchema), customerOtpVerifyHandler);
