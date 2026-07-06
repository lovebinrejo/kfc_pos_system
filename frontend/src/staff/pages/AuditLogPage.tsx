import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/apiClient';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface AuditLogRow {
  id: string;
  actorType: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  ipAddress: string | null;
  createdAt: string;
}

export default function AuditLogPage() {
  const [entityType, setEntityType] = useState('');
  const [entityId, setEntityId] = useState('');
  const [actorId, setActorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data: logs, isLoading } = useQuery({
    queryKey: ['audit-logs', entityType, entityId, actorId, from, to],
    queryFn: async () =>
      (
        await api.get<AuditLogRow[]>('/audit-logs', {
          params: {
            entityType: entityType || undefined,
            entityId: entityId || undefined,
            actorId: actorId || undefined,
            from: from || undefined,
            to: to || undefined,
          },
        })
      ).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Audit Log</h2>
        <p className="text-muted-foreground">System-wide trail of sensitive actions (voids, approvals, overrides). Most recent 200 shown.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Entity type</Label>
            <Input placeholder="e.g. Order" value={entityType} onChange={(e) => setEntityType(e.target.value)} className="w-40" />
          </div>
          <div className="space-y-1.5">
            <Label>Entity ID</Label>
            <Input value={entityId} onChange={(e) => setEntityId(e.target.value)} className="w-56" />
          </div>
          <div className="space-y-1.5">
            <Label>Actor ID</Label>
            <Input value={actorId} onChange={(e) => setActorId(e.target.value)} className="w-56" />
          </div>
          <div className="space-y-1.5">
            <Label>From</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : logs?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No audit log entries match these filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Actor</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                    <th className="py-2 pr-4 font-medium">Entity</th>
                    <th className="py-2 pr-4 font-medium">IP</th>
                    <th className="py-2 pr-4 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {logs?.map((log) => (
                    <Fragment key={log.id}>
                      <tr className="border-b border-border last:border-0">
                        <td className="py-2 pr-4">{new Date(log.createdAt).toLocaleString()}</td>
                        <td className="py-2 pr-4">
                          {log.actorType}
                          {log.actorId ? ` · ${log.actorId.slice(0, 8)}` : ''}
                        </td>
                        <td className="py-2 pr-4">{log.action}</td>
                        <td className="py-2 pr-4">
                          {log.entityType} · {log.entityId.slice(0, 8)}
                        </td>
                        <td className="py-2 pr-4">{log.ipAddress ?? '—'}</td>
                        <td className="py-2 pr-4">
                          <button
                            className="text-xs text-primary underline"
                            onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                          >
                            {expanded === log.id ? 'Hide' : 'Details'}
                          </button>
                        </td>
                      </tr>
                      {expanded === log.id && (
                        <tr className="border-b border-border last:border-0 bg-muted/30">
                          <td colSpan={6} className="p-3">
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div>
                                <p className="mb-1 font-medium">Before</p>
                                <pre className="overflow-x-auto rounded bg-muted p-2">{JSON.stringify(log.beforeJson, null, 2) ?? 'null'}</pre>
                              </div>
                              <div>
                                <p className="mb-1 font-medium">After</p>
                                <pre className="overflow-x-auto rounded bg-muted p-2">{JSON.stringify(log.afterJson, null, 2) ?? 'null'}</pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
