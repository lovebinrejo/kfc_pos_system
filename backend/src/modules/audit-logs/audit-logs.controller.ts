import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/middleware/error.middleware';
import * as auditLogsService from './audit-logs.service';

export const listAuditLogsHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json(
    await auditLogsService.listAuditLogs({
      entityType: req.query.entityType as string | undefined,
      entityId: req.query.entityId as string | undefined,
      actorId: req.query.actorId as string | undefined,
      actorType: req.query.actorType as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
    }),
  );
});
