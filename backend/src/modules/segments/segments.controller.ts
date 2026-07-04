import type { Request, Response } from 'express';
import type { SegmentCriteria } from '@pos/shared';
import { asyncHandler } from '../../common/middleware/error.middleware';
import { AppError } from '../../common/errors/AppError';
import * as segmentsService from './segments.service';

export const listSegmentsHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json(await segmentsService.listSegments());
});

export const getSegmentHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await segmentsService.getSegment(req.params.id));
});

export const createSegmentHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.staff) throw AppError.unauthorized();
  res.status(201).json(await segmentsService.createSegment(req.body, req.staff.sub));
});

export const updateSegmentHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(await segmentsService.updateSegment(req.params.id, req.body));
});

export const deleteSegmentHandler = asyncHandler(async (req: Request, res: Response) => {
  await segmentsService.deleteSegment(req.params.id);
  res.status(204).send();
});

export const previewSegmentMembersHandler = asyncHandler(async (req: Request, res: Response) => {
  const segment = await segmentsService.getSegment(req.params.id);
  const ids = await segmentsService.resolveSegmentCustomerIds(segment.criteriaJson as SegmentCriteria);
  res.json({ count: ids.length });
});
