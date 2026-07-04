import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createLoyaltyTierSchema, type CreateLoyaltyTierInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface TierRow {
  id: string;
  name: string;
  minPoints: number;
  earnMultiplier: string;
  benefits: string | null;
}

export default function LoyaltyTiersPage() {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: tiers, isLoading } = useQuery({
    queryKey: ['loyalty-tiers'],
    queryFn: async () => (await api.get<TierRow[]>('/loyalty/tiers')).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateLoyaltyTierInput>({
    resolver: zodResolver(createLoyaltyTierSchema),
    defaultValues: { minPoints: 0, earnMultiplier: 1 },
  });

  const createTier = useMutation({
    mutationFn: (values: CreateLoyaltyTierInput) => api.post('/loyalty/tiers', values),
    onSuccess: () => {
      toast.success('Loyalty tier created');
      queryClient.invalidateQueries({ queryKey: ['loyalty-tiers'] });
      reset({ minPoints: 0, earnMultiplier: 1 });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create tier')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Loyalty Tiers</h2>
          <p className="text-muted-foreground">Customers earn 1 point per $1 spent (before tier multiplier); 100 points = $1 redeemable.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add tier'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New tier</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createTier.mutate(values))} className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input placeholder="Gold" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Min points to qualify</Label>
                <Input type="number" {...register('minPoints', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Earn multiplier</Label>
                <Input type="number" step="0.1" {...register('earnMultiplier', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Benefits (optional)</Label>
                <Input {...register('benefits')} />
              </div>
              <div className="sm:col-span-4">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create tier'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All tiers</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-2">
              {tiers?.map((t) => (
                <div key={t.id} className="rounded-md border border-border p-3">
                  <p className="font-medium">
                    {t.name} · {t.minPoints}+ points · {t.earnMultiplier}x earn
                  </p>
                  {t.benefits && <p className="text-sm text-muted-foreground">{t.benefits}</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
