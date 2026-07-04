import { Router } from 'express';
import { requireStaffAuth, requireCustomerAuth } from '../../common/middleware/auth.middleware';
import {
  listStaffNotificationsHandler,
  staffUnreadCountHandler,
  markStaffNotificationReadHandler,
  listCustomerNotificationsHandler,
  customerUnreadCountHandler,
  markCustomerNotificationReadHandler,
} from './notifications.controller';

export const notificationsRouter = Router();

notificationsRouter.use(requireStaffAuth);
notificationsRouter.get('/', listStaffNotificationsHandler);
notificationsRouter.get('/unread-count', staffUnreadCountHandler);
notificationsRouter.patch('/:id/read', markStaffNotificationReadHandler);

export const customerNotificationsRouter = Router();

customerNotificationsRouter.use(requireCustomerAuth);
customerNotificationsRouter.get('/', listCustomerNotificationsHandler);
customerNotificationsRouter.get('/unread-count', customerUnreadCountHandler);
customerNotificationsRouter.patch('/:id/read', markCustomerNotificationReadHandler);
