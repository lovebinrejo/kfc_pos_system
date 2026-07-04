import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createDiscountSchema, type CreateDiscountInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface DiscountRow {
  id: string;
  code: string | null;
  name: string;
  kind: string;
  value: string;
  appliesTo: string;
  isActive: boolean;
  targetProduct: { name: string } | null;
  targetCategory: { name: string } | null;
}

interface ProductOption {
  id: string;
  name: string;
}
interface CategoryOption {
  id: string;
  name: string;
}
interface SegmentOption {
  id: string;
  name: string;
}

export default function DiscountsPage() {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: discounts, isLoading } = useQuery({
    queryKey: ['discounts'],
    queryFn: async () => (await api.get<DiscountRow[]>('/discounts')).data,
  });
  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: async () => (await api.get<ProductOption[]>('/products')).data,
  });
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<CategoryOption[]>('/categories')).data,
  });
  const { data: segments } = useQuery({
    queryKey: ['segments'],
    queryFn: async () => (await api.get<SegmentOption[]>('/segments')).data,
  });

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateDiscountInput>({
    resolver: zodResolver(createDiscountSchema),
    defaultValues: { kind: 'PERCENTAGE', appliesTo: 'ORDER', value: 0 },
  });

  const kind = watch('kind');
  const appliesTo = watch('appliesTo');

  const createDiscount = useMutation({
    mutationFn: (values: CreateDiscountInput) => api.post('/discounts', values),
    onSuccess: () => {
      toast.success('Discount created');
      queryClient.invalidateQueries({ queryKey: ['discounts'] });
      reset({ kind: 'PERCENTAGE', appliesTo: 'ORDER', value: 0 });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create discount')),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/discounts/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['discounts'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update discount')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Discounts &amp; Promotions</h2>
          <p className="text-muted-foreground">Coupon codes and BOGO promotions applied at checkout.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add discount'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New discount</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createDiscount.mutate(values))} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Code (optional)</Label>
                <Input placeholder="SAVE10" {...register('code')} />
              </div>
              <div className="space-y-1.5">
                <Label>Kind</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('kind')}>
                  <option value="PERCENTAGE">Percentage off</option>
                  <option value="FLAT">Flat amount off</option>
                  <option value="BOGO">Buy X get Y</option>
                </select>
              </div>

              {kind !== 'BOGO' && (
                <div className="space-y-1.5">
                  <Label>Value {kind === 'PERCENTAGE' ? '(%)' : '($)'}</Label>
                  <Input type="number" step="0.01" {...register('value', { valueAsNumber: true })} />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Applies to</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('appliesTo')}>
                  <option value="ORDER">Whole order</option>
                  <option value="CATEGORY">A category</option>
                  <option value="PRODUCT">A product</option>
                </select>
              </div>

              {appliesTo === 'PRODUCT' && (
                <div className="space-y-1.5">
                  <Label>Target product</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('targetProductId')}>
                    <option value="">Select...</option>
                    {products?.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {appliesTo === 'CATEGORY' && (
                <div className="space-y-1.5">
                  <Label>Target category</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('targetCategoryId')}>
                    <option value="">Select...</option>
                    {categories?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {kind === 'BOGO' && (
                <>
                  <div className="space-y-1.5">
                    <Label>Buy quantity</Label>
                    <Input type="number" {...register('buyQuantity', { valueAsNumber: true })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Get quantity free</Label>
                    <Input type="number" {...register('getQuantity', { valueAsNumber: true })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Discount on free items (%)</Label>
                    <Input type="number" defaultValue={100} {...register('getDiscountPercent', { valueAsNumber: true })} />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label>Min order amount</Label>
                <Input type="number" step="0.01" {...register('minOrderAmount', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Max discount amount</Label>
                <Input type="number" step="0.01" {...register('maxDiscountAmount', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Auto-approve under $</Label>
                <Input type="number" step="0.01" {...register('autoApproveUnderAmount', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Usage limit (total)</Label>
                <Input type="number" {...register('usageLimitTotal', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Usage limit (per customer)</Label>
                <Input type="number" {...register('usageLimitPerCustomer', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Restrict to segment (optional)</Label>
                <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...register('segmentId')}>
                  <option value="">All customers</option>
                  {segments?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create discount'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All discounts</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Code</th>
                    <th className="py-2 pr-4 font-medium">Kind</th>
                    <th className="py-2 pr-4 font-medium">Value</th>
                    <th className="py-2 pr-4 font-medium">Applies to</th>
                    <th className="py-2 pr-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {discounts?.map((d) => (
                    <tr key={d.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{d.name}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{d.code ?? '—'}</td>
                      <td className="py-2 pr-4">{d.kind}</td>
                      <td className="py-2 pr-4">{d.value}</td>
                      <td className="py-2 pr-4">{d.targetProduct?.name ?? d.targetCategory?.name ?? d.appliesTo}</td>
                      <td className="py-2 pr-4">
                        <Button variant="outline" size="sm" onClick={() => toggleActive.mutate({ id: d.id, isActive: !d.isActive })}>
                          {d.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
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
