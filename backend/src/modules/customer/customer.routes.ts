import { Router } from 'express';
import { updateCustomerProfileSchema } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireCustomerAuth } from '../../common/middleware/auth.middleware';
import {
  getMenuHandler,
  getProfileHandler,
  updateProfileHandler,
  getOrderHistoryHandler,
  getLoyaltySummaryHandler,
  getEligibleOffersHandler,
} from './customer.controller';

export const customerRouter = Router();

// Browsing the menu doesn't require login, matching a typical customer app.
customerRouter.get('/menu', getMenuHandler);

customerRouter.get('/me', requireCustomerAuth, getProfileHandler);
customerRouter.patch('/me', requireCustomerAuth, validate(updateCustomerProfileSchema), updateProfileHandler);
customerRouter.get('/orders', requireCustomerAuth, getOrderHistoryHandler);
customerRouter.get('/loyalty', requireCustomerAuth, getLoyaltySummaryHandler);
customerRouter.get('/offers', requireCustomerAuth, getEligibleOffersHandler);
