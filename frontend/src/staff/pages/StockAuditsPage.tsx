import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface AuditItemRow {
  id: string;
  ingredientId: string;
  systemQuantity: string;
  countedQuantity: string | null;
  varianceQuantity: string | null;
  ingredient: { name: string; unit: string };
}

interface AuditRow {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  startedBy: { name: string };
  items: AuditItemRow[];
}

export default function StockAuditsPage() {
  const queryClient = useQueryClient();
  const [counts, setCounts] = useState<Record<string, string>>({});

  const { data: audits, isLoading } = useQuery({
    queryKey: ['stock-audits'],
    queryFn: async () => (await api.get<AuditRow[]>('/stock-audits')).data,
  });

  const activeAudit = audits?.find((a) => a.status === 'IN_PROGRESS');

  const startAudit = useMutation({
    mutationFn: () => api.post('/stock-audits/start'),
    onSuccess: () => {
      toast.success('Stock audit started');
      queryClient.invalidateQueries({ queryKey: ['stock-audits'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not start audit')),
  });

  const submitCounts = useMutation({
    mutationFn: () =>
      api.post(`/stock-audits/${activeAudit!.id}/counts`, {
        items: Object.entries(counts)
          .filter(([, v]) => v !== '')
          .map(([ingredientId, v]) => ({ ingredientId, countedQuantity: Number(v) })),
      }),
    onSuccess: () => {
      toast.success('Counts submitted');
      queryClient.invalidateQueries({ queryKey: ['stock-audits'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not submit counts')),
  });

  const completeAudit = useMutation({
    mutationFn: () => api.post(`/stock-audits/${activeAudit!.id}/complete`),
    onSuccess: () => {
      toast.success('Audit completed — stock reconciled');
      queryClient.invalidateQueries({ queryKey: ['stock-audits'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
      setCounts({});
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not complete audit')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Stock Audits</h2>
          <p className="text-muted-foreground">Physical counts reconciled against system stock.</p>
        </div>
        {!activeAudit && (
          <Button onClick={() => startAudit.mutate()} disabled={startAudit.isPending}>
            Start audit
          </Button>
        )}
      </div>

      {activeAudit && (
        <Card>
          <CardHeader>
            <CardTitle>In-progress audit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4 font-medium">Ingredient</th>
                  <th className="py-2 pr-4 font-medium">System qty</th>
                  <th className="py-2 pr-4 font-medium">Counted qty</th>
                  <th className="py-2 pr-4 font-medium">Variance</th>
                </tr>
              </thead>
              <tbody>
                {activeAudit.items.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">{item.ingredient.name}</td>
                    <td className="py-2 pr-4">
                      {item.systemQuantity} {item.ingredient.unit}
                    </td>
                    <td className="py-2 pr-4">
                      <Input
                        type="number"
                        step="0.001"
                        className="w-28"
                        defaultValue={item.countedQuantity ?? ''}
                        onChange={(e) => setCounts((prev) => ({ ...prev, [item.ingredientId]: e.target.value }))}
                      />
                    </td>
                    <td className="py-2 pr-4">{item.varianceQuantity ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => submitCounts.mutate()} disabled={submitCounts.isPending}>
                Submit counts
              </Button>
              <Button onClick={() => completeAudit.mutate()} disabled={completeAudit.isPending}>
                Complete audit
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-2">
              {audits
                ?.filter((a) => a.status === 'COMPLETED')
                .map((a) => (
                  <div key={a.id} className="rounded-md border border-border p-2 text-sm">
                    Started {new Date(a.startedAt).toLocaleString()} by {a.startedBy.name} — completed{' '}
                    {a.completedAt && new Date(a.completedAt).toLocaleString()}
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
