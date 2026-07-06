import { Router } from 'express';
import { createFeedbackSchema, respondToFeedbackSchema, Permission } from '@pos/shared';
import { validate } from '../../common/middleware/validate.middleware';
import { requireStaffAuth, requireCustomerAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { createFeedbackHandler, getMyFeedbackHandler, listFeedbackHandler, respondToFeedbackHandler } from './feedback.controller';

export const feedbackRouter = Router();
feedbackRouter.use(requireStaffAuth, requirePermission(Permission.REPORTS_VIEW));
feedbackRouter.get('/', listFeedbackHandler);
feedbackRouter.post('/:id/respond', validate(respondToFeedbackSchema), respondToFeedbackHandler);

export const customerFeedbackRouter = Router();
customerFeedbackRouter.use(requireCustomerAuth);
customerFeedbackRouter.get('/', getMyFeedbackHandler);
customerFeedbackRouter.post('/', validate(createFeedbackSchema), createFeedbackHandler);
