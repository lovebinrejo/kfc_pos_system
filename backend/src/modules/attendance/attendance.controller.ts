import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as attendanceService from './attendance.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const clockInHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.status(201).json(await attendanceService.clockIn(staff.sub, staff.branchId));
});

export const clockOutHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await attendanceService.clockOut(staff.sub));
});

export const getMyAttendanceHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await attendanceService.getMyAttendance(staff.sub));
});

export const listAttendanceHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(
    await attendanceService.listAttendance(staff.branchId, {
      userId: req.query.userId as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
    }),
  );
});
