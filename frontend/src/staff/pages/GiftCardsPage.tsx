import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { issueGiftCardSchema, type IssueGiftCardInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface GiftCardRow {
  id: string;
  code: string;
  initialBalance: string;
  currentBalance: string;
  status: string;
  issuedToCustomer: { name: string; phone: string } | null;
}

export default function GiftCardsPage() {
  const [showForm, setShowForm] = useState(false);
  const [reloadAmounts, setReloadAmounts] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { data: giftCards, isLoading } = useQuery({
    queryKey: ['gift-cards'],
    queryFn: async () => (await api.get<GiftCardRow[]>('/gift-cards')).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IssueGiftCardInput>({ resolver: zodResolver(issueGiftCardSchema) });

  const issueGiftCard = useMutation({
    mutationFn: (values: IssueGiftCardInput) => api.post('/gift-cards', values),
    onSuccess: (res) => {
      toast.success(`Gift card issued: ${res.data.code}`);
      queryClient.invalidateQueries({ queryKey: ['gift-cards'] });
      reset();
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not issue gift card')),
  });

  const reloadGiftCard = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => api.post(`/gift-cards/${id}/reload`, { amount }),
    onSuccess: () => {
      toast.success('Gift card reloaded');
      queryClient.invalidateQueries({ queryKey: ['gift-cards'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not reload gift card')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gift Cards</h2>
          <p className="text-muted-foreground">Issue and reload stored-value cards; redeemed as a payment method at checkout.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Issue gift card'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Issue gift card</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => issueGiftCard.mutate(values))} className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label>Initial balance</Label>
                <Input type="number" step="0.01" {...register('initialBalance', { valueAsNumber: true })} />
                {errors.initialBalance && <p className="text-xs text-destructive">{errors.initialBalance.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Customer phone (optional)</Label>
                <Input {...register('customerPhone')} />
              </div>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Issuing...' : 'Issue'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All gift cards</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Code</th>
                    <th className="py-2 pr-4 font-medium">Balance</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Customer</th>
                    <th className="py-2 pr-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {giftCards?.map((gc) => (
                    <tr key={gc.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4 font-mono text-xs">{gc.code}</td>
                      <td className="py-2 pr-4">
                        ${Number(gc.currentBalance).toFixed(2)} / ${Number(gc.initialBalance).toFixed(2)}
                      </td>
                      <td className="py-2 pr-4">{gc.status}</td>
                      <td className="py-2 pr-4">{gc.issuedToCustomer?.phone ?? '—'}</td>
                      <td className="py-2 pr-4">
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Amount"
                            className="w-24"
                            value={reloadAmounts[gc.id] ?? ''}
                            onChange={(e) => setReloadAmounts((prev) => ({ ...prev, [gc.id]: e.target.value }))}
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const amount = Number(reloadAmounts[gc.id]);
                              if (!amount) return toast.error('Enter an amount');
                              reloadGiftCard.mutate({ id: gc.id, amount });
                            }}
                          >
                            Reload
                          </Button>
                        </div>
                      </td>
                    </tr>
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
