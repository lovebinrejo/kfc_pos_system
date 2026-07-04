import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createSegmentSchema, type CreateSegmentInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface SegmentRow {
  id: string;
  name: string;
  criteriaJson: {
    tierId?: string;
    minLoyaltyPoints?: number;
    minOrderCount?: number;
    inactiveSinceDays?: number;
    optInChannel?: string;
  };
  _count: { campaigns: number; discounts: number };
}

interface TierOption {
  id: string;
  name: string;
}

function describeCriteria(criteria: SegmentRow['criteriaJson'], tiers: TierOption[] | undefined) {
  const parts: string[] = [];
  if (criteria.tierId) parts.push(`Tier: ${tiers?.find((t) => t.id === criteria.tierId)?.name ?? criteria.tierId}`);
  if (criteria.minLoyaltyPoints !== undefined) parts.push(`≥${criteria.minLoyaltyPoints} pts`);
  if (criteria.minOrderCount !== undefined) parts.push(`≥${criteria.minOrderCount} orders`);
  if (criteria.inactiveSinceDays !== undefined) parts.push(`inactive ${criteria.inactiveSinceDays}+ days`);
  if (criteria.optInChannel) parts.push(`opted in to ${criteria.optInChannel}`);
  return parts.length ? parts.join(' · ') : 'All customers';
}

export default function SegmentsPage() {
  const [showForm, setShowForm] = useState(false);
  const [previewCounts, setPreviewCounts] = useState<Record<string, number>>({});
  const queryClient = useQueryClient();

  const { data: segments, isLoading } = useQuery({
    queryKey: ['segments'],
    queryFn: async () => (await api.get<SegmentRow[]>('/segments')).data,
  });
  const { data: tiers } = useQuery({
    queryKey: ['loyalty-tiers'],
    queryFn: async () => (await api.get<TierOption[]>('/loyalty/tiers')).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateSegmentInput>({
    resolver: zodResolver(createSegmentSchema),
    defaultValues: { criteria: {} },
  });

  const createSegment = useMutation({
    mutationFn: (values: CreateSegmentInput) => api.post('/segments', values),
    onSuccess: () => {
      toast.success('Segment created');
      queryClient.invalidateQueries({ queryKey: ['segments'] });
      reset({ criteria: {} });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create segment')),
  });

  const previewSegment = useMutation({
    mutationFn: (id: string) => api.get<{ count: number }>(`/segments/${id}/preview`),
    onSuccess: (res, id) => setPreviewCounts((prev) => ({ ...prev, [id]: res.data.count })),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not preview segment')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Customer Segments</h2>
          <p className="text-muted-foreground">Membership is evaluated live from customer data — not a fixed list.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add segment'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New segment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createSegment.mutate(values))} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input placeholder="Big spenders" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Loyalty tier</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('criteria.tierId')}>
                  <option value="">Any tier</option>
                  {tiers?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Min loyalty points</Label>
                <Input type="number" {...register('criteria.minLoyaltyPoints', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Min order count</Label>
                <Input type="number" {...register('criteria.minOrderCount', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Inactive since (days)</Label>
                <Input type="number" {...register('criteria.inactiveSinceDays', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Opted in to channel</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('criteria.optInChannel')}>
                  <option value="">Any</option>
                  <option value="sms">SMS</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create segment'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All segments</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-2">
              {segments?.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-md border border-border p-3">
                  <div>
                    <p className="font-medium">{s.name}</p>
                    <p className="text-sm text-muted-foreground">{describeCriteria(s.criteriaJson, tiers)}</p>
                    <p className="text-xs text-muted-foreground">
                      {s._count.campaigns} campaign(s) · {s._count.discounts} discount(s) linked
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => previewSegment.mutate(s.id)} disabled={previewSegment.isPending}>
                    {previewCounts[s.id] !== undefined ? `${previewCounts[s.id]} member(s)` : 'Preview members'}
                  </Button>
                </div>
              ))}
              {!segments?.length && <p className="text-sm text-muted-foreground">No segments yet.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
