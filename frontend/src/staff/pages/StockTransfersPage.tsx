import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { createStockTransferSchema, type CreateStockTransferInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface BranchOption {
  id: string;
  name: string;
}

interface IngredientOption {
  id: string;
  name: string;
  unit: string;
}

interface TransferRow {
  id: string;
  status: string;
  createdAt: string;
  fromBranch: { name: string };
  toBranch: { name: string };
  items: { id: string; quantity: string; ingredient: { name: string; unit: string } }[];
}

export default function StockTransfersPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => (await api.get<BranchOption[]>('/branches')).data,
  });
  const { data: ingredients } = useQuery({
    queryKey: ['ingredients'],
    queryFn: async () => (await api.get<IngredientOption[]>('/ingredients')).data,
  });
  const { data: transfers, isLoading } = useQuery({
    queryKey: ['stock-transfers'],
    queryFn: async () => (await api.get<TransferRow[]>('/stock-transfers')).data,
  });

  const { register, control, handleSubmit, reset } = useForm<CreateStockTransferInput>({
    resolver: zodResolver(createStockTransferSchema),
    defaultValues: { toBranchId: '', items: [{ ingredientId: '', quantity: 1 }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const createTransfer = useMutation({
    mutationFn: (values: CreateStockTransferInput) => api.post('/stock-transfers', values),
    onSuccess: () => {
      toast.success('Transfer created');
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] });
      reset({ toBranchId: '', items: [{ ingredientId: '', quantity: 1 }] });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create transfer')),
  });

  const dispatchTransfer = useMutation({
    mutationFn: (id: string) => api.post(`/stock-transfers/${id}/dispatch`),
    onSuccess: () => {
      toast.success('Transfer dispatched');
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not dispatch transfer')),
  });

  const receiveTransfer = useMutation({
    mutationFn: (id: string) => api.post(`/stock-transfers/${id}/receive`),
    onSuccess: () => {
      toast.success('Transfer received');
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not receive transfer')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Warehouse Transfers</h2>
          <p className="text-muted-foreground">Move stock between branches.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'New transfer'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New transfer</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createTransfer.mutate(values))} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Destination branch</Label>
                <select className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm" {...register('toBranchId')}>
                  <option value="">Select branch...</option>
                  {branches?.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              {fields.map((field, index) => (
                <div key={field.id} className="flex items-center gap-2">
                  <select className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm" {...register(`items.${index}.ingredientId`)}>
                    <option value="">Select ingredient...</option>
                    {ingredients?.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unit})
                      </option>
                    ))}
                  </select>
                  <Input type="number" step="0.001" placeholder="Qty" className="w-24" {...register(`items.${index}.quantity`, { valueAsNumber: true })} />
                  <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => append({ ingredientId: '', quantity: 1 })}>
                <Plus className="h-4 w-4" /> Add line
              </Button>
              <Button type="submit" className="w-full">
                Create transfer
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All transfers</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-3">
              {transfers?.map((t) => (
                <div key={t.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {t.fromBranch.name} → {t.toBranch.name} · <span className="uppercase">{t.status}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleString()}</p>
                    </div>
                    <div className="flex gap-2">
                      {t.status === 'DRAFT' && (
                        <Button size="sm" onClick={() => dispatchTransfer.mutate(t.id)} disabled={dispatchTransfer.isPending}>
                          Dispatch
                        </Button>
                      )}
                      {t.status === 'IN_TRANSIT' && (
                        <Button size="sm" onClick={() => receiveTransfer.mutate(t.id)} disabled={receiveTransfer.isPending}>
                          Receive
                        </Button>
                      )}
                    </div>
                  </div>
                  <ul className="mt-2 text-sm text-muted-foreground">
                    {t.items.map((item) => (
                      <li key={item.id}>
                        {item.ingredient.name}: {item.quantity} {item.ingredient.unit}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
