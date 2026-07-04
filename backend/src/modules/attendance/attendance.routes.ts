import { Router } from 'express';
import { Permission } from '@pos/shared';
import { requireStaffAuth } from '../../common/middleware/auth.middleware';
import { requirePermission } from '../../common/middleware/rbac.middleware';
import { clockInHandler, clockOutHandler, getMyAttendanceHandler, listAttendanceHandler } from './attendance.controller';

export const attendanceRouter = Router();

attendanceRouter.use(requireStaffAuth);

attendanceRouter.get('/me', getMyAttendanceHandler);
attendanceRouter.post('/clock-in', clockInHandler);
attendanceRouter.post('/clock-out', clockOutHandler);
attendanceRouter.get('/', requirePermission(Permission.USER_MANAGE), listAttendanceHandler);
