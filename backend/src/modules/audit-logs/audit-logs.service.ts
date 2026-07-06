import { prisma } from '../../common/prisma';

interface AuditLogFilters {
  entityType?: string;
  entityId?: string;
  actorId?: string;
  actorType?: string;
  from?: string;
  to?: string;
}

export function listAuditLogs(filters: AuditLogFilters) {
  return prisma.auditLog.findMany({
    where: {
      entityType: filters.entityType,
      entityId: filters.entityId,
      actorId: filters.actorId,
      actorType: filters.actorType as never,
      createdAt: { gte: filters.from ? new Date(filters.from) : undefined, lte: filters.to ? new Date(filters.to) : undefined },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
}
