import type { Request, Response } from 'express';
import { Permission } from '@pos/shared';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as branchesService from './branches.service';

function requireStaff(req: Request) {
  if (!req.staff) throw AppError.unauthorized();
  return req.staff;
}

export const listBranchesHandler = asyncHandler(async (req: Request, res: Response) => {
  const staff = requireStaff(req);
  res.json(await branchesService.listBranches(staff.permissions.includes(Permission.BRANCH_MANAGE)));
});

export const listMyBranchesHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await branchesService.listAccessibleBranches(requireStaff(req)));
});

export const createBranchHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await branchesService.createBranch(req.body));
});

export const updateBranchHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await branchesService.updateBranch(req.params.id, req.body));
});

export const getBranchSummaryHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await branchesService.getBranchSummary());
});
