import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createCampaignSchema, type CreateCampaignInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface CampaignRow {
  id: string;
  name: string;
  channel: string;
  status: string;
  messageTemplate: string;
  scheduledAt: string | null;
  segment: { name: string } | null;
  linkedDiscount: { code: string | null; name: string } | null;
  _count: { recipients: number };
}

interface CampaignDetail extends CampaignRow {
  recipients: {
    id: string;
    status: string;
    sentAt: string | null;
    customer: { name: string; phone: string };
  }[];
}

interface SegmentOption {
  id: string;
  name: string;
}
interface DiscountOption {
  id: string;
  name: string;
  code: string | null;
}

const statusStyles: Record<string, string> = {
  DRAFT: 'bg-muted text-muted-foreground',
  SCHEDULED: 'bg-blue-500/15 text-blue-600',
  SENDING: 'bg-amber-500/15 text-amber-600',
  SENT: 'bg-emerald-500/15 text-emerald-600',
};

export default function CampaignsPage() {
  const [showForm, setShowForm] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: campaigns, isLoading } = useQuery({
    queryKey: ['campaigns'],
    queryFn: async () => (await api.get<CampaignRow[]>('/campaigns')).data,
  });
  const { data: segments } = useQuery({
    queryKey: ['segments'],
    queryFn: async () => (await api.get<SegmentOption[]>('/segments')).data,
  });
  const { data: discounts } = useQuery({
    queryKey: ['discounts'],
    queryFn: async () => (await api.get<DiscountOption[]>('/discounts')).data,
  });
  const { data: detail } = useQuery({
    queryKey: ['campaigns', selectedId],
    queryFn: async () => (await api.get<CampaignDetail>(`/campaigns/${selectedId}`)).data,
    enabled: !!selectedId,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateCampaignInput>({
    resolver: zodResolver(createCampaignSchema),
    defaultValues: { channel: 'SMS' },
  });

  const createCampaign = useMutation({
    mutationFn: (values: CreateCampaignInput) => api.post('/campaigns', values),
    onSuccess: () => {
      toast.success('Campaign created');
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      reset({ channel: 'SMS' });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create campaign')),
  });

  const sendNow = useMutation({
    mutationFn: (id: string) => api.post(`/campaigns/${id}/send-now`),
    onSuccess: (_res, id) => {
      toast.success('Campaign sent');
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns', id] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not send campaign')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Marketing Campaigns</h2>
          <p className="text-muted-foreground">Send simulated WhatsApp/SMS/Facebook/LinkedIn/Email blasts to a segment or everyone.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'New campaign'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New campaign</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createCampaign.mutate(values))} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input placeholder="Weekend Combo Offer" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Channel</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('channel')}>
                  <option value="SMS">SMS</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="FACEBOOK">Facebook</option>
                  <option value="LINKEDIN">LinkedIn</option>
                  <option value="EMAIL">Email</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Segment</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('segmentId')}>
                  <option value="">All customers</option>
                  {segments?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Linked discount (for {'{{code}}'})</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('linkedDiscountId')}>
                  <option value="">None</option>
                  {discounts?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.code ? `(${d.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Message template</Label>
                <textarea
                  rows={3}
                  placeholder="Hi {{name}}, use code {{code}} for 20% off this weekend!"
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...register('messageTemplate')}
                />
                {errors.messageTemplate && <p className="text-xs text-destructive">{errors.messageTemplate.message}</p>}
                <p className="text-xs text-muted-foreground">Use {'{{name}}'} and {'{{code}}'} placeholders — filled in per customer at send time.</p>
              </div>
              <div className="space-y-1.5">
                <Label>Schedule for later (optional)</Label>
                <Input type="datetime-local" {...register('scheduledAt')} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create campaign'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All campaigns</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-2">
              {campaigns?.map((c) => (
                <div key={c.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {c.name}{' '}
                        <span className={cn('ml-2 rounded-full px-2 py-0.5 text-xs font-medium', statusStyles[c.status] ?? 'bg-muted')}>
                          {c.status}
                        </span>
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {c.channel} · {c.segment?.name ?? 'All customers'} · {c._count.recipients} recipient(s)
                        {c.linkedDiscount && ` · ${c.linkedDiscount.code ?? c.linkedDiscount.name}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setSelectedId(selectedId === c.id ? null : c.id)}>
                        {selectedId === c.id ? 'Hide' : 'View'}
                      </Button>
                      {(c.status === 'DRAFT' || c.status === 'SCHEDULED') && (
                        <Button size="sm" onClick={() => sendNow.mutate(c.id)} disabled={sendNow.isPending}>
                          Send now
                        </Button>
                      )}
                    </div>
                  </div>

                  {selectedId === c.id && detail && (
                    <div className="mt-3 border-t border-border pt-3">
                      <p className="mb-2 text-sm italic text-muted-foreground">"{detail.messageTemplate}"</p>
                      {detail.recipients.length ? (
                        <div className="max-h-64 overflow-y-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="text-muted-foreground">
                              <tr>
                                <th className="py-1 pr-4 font-medium">Customer</th>
                                <th className="py-1 pr-4 font-medium">Phone</th>
                                <th className="py-1 pr-4 font-medium">Status</th>
                                <th className="py-1 pr-4 font-medium">Sent at</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detail.recipients.map((r) => (
                                <tr key={r.id} className="border-t border-border">
                                  <td className="py-1 pr-4">{r.customer.name}</td>
                                  <td className="py-1 pr-4">{r.customer.phone}</td>
                                  <td className="py-1 pr-4">{r.status}</td>
                                  <td className="py-1 pr-4">{r.sentAt ? new Date(r.sentAt).toLocaleString() : '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No recipients yet — click "Send now" to resolve the segment and dispatch.</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {!campaigns?.length && <p className="text-sm text-muted-foreground">No campaigns yet.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
