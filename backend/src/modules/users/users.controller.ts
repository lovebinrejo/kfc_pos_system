import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as usersService from './users.service';

export const listUsersHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await usersService.listUsers());
});

export const createUserHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await usersService.createUser(req.body));
});

export const updateUserHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await usersService.updateUser(req.params.id, req.body));
});

export const listRolesHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await usersService.listRoles());
});

export const listBranchAccessHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await usersService.listBranchAccess(req.params.id));
});

export const grantBranchAccessHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await usersService.grantBranchAccess(req.params.id, req.body.branchId));
});

export const revokeBranchAccessHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await usersService.revokeBranchAccess(req.params.id, req.params.branchId));
});
