import { prisma } from '../prisma';
import type { ActorType } from '@prisma/client';

interface WriteAuditInput {
  actorType: ActorType;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string;
}

export function writeAudit(input: WriteAuditInput) {
  return prisma.auditLog.create({
    data: {
      actorType: input.actorType,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeJson: input.beforeJson as never,
      afterJson: input.afterJson as never,
      ipAddress: input.ipAddress,
    },
  });
}
