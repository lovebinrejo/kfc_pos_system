import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createIngredientSchema, type CreateIngredientInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface IngredientRow {
  id: string;
  name: string;
  unit: string;
  currentStock: string;
  reorderLevel: string;
  unitCost: string;
  isActive: boolean;
}

export default function IngredientsPage() {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: ingredients, isLoading } = useQuery({
    queryKey: ['ingredients'],
    queryFn: async () => (await api.get<IngredientRow[]>('/ingredients')).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateIngredientInput>({
    resolver: zodResolver(createIngredientSchema),
    defaultValues: { reorderLevel: 0, unitCost: 0 },
  });

  const createIngredient = useMutation({
    mutationFn: (values: CreateIngredientInput) => api.post('/ingredients', values),
    onSuccess: () => {
      toast.success('Ingredient created');
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
      reset({ name: '', unit: '', reorderLevel: 0, unitCost: 0 });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create ingredient')),
  });

  const adjustStock = useMutation({
    mutationFn: ({ id, quantityDelta, reason }: { id: string; quantityDelta: number; reason: string }) =>
      api.post(`/ingredients/${id}/adjust`, { quantityDelta, reason }),
    onSuccess: () => {
      toast.success('Stock adjusted');
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not adjust stock')),
  });

  const handleAdjust = (ingredient: IngredientRow) => {
    const deltaStr = window.prompt(`Adjust ${ingredient.name} stock by (use negative for wastage/removal):`);
    if (!deltaStr) return;
    const quantityDelta = Number(deltaStr);
    if (Number.isNaN(quantityDelta) || quantityDelta === 0) return toast.error('Enter a non-zero number');
    const reason = window.prompt('Reason for adjustment?') ?? '';
    if (!reason) return toast.error('A reason is required');
    adjustStock.mutate({ id: ingredient.id, quantityDelta, reason });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Ingredients</h2>
          <p className="text-muted-foreground">Raw materials tracked against recipes and purchases.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add ingredient'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New ingredient</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createIngredient.mutate(values))} className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Unit</Label>
                <Input placeholder="kg / l / pcs" {...register('unit')} />
                {errors.unit && <p className="text-xs text-destructive">{errors.unit.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Reorder level</Label>
                <Input type="number" step="0.001" {...register('reorderLevel', { valueAsNumber: true })} />
              </div>
              <div className="space-y-1.5">
                <Label>Unit cost</Label>
                <Input type="number" step="0.01" {...register('unitCost', { valueAsNumber: true })} />
              </div>
              <div className="sm:col-span-4">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create ingredient'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All ingredients</CardTitle>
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
                    <th className="py-2 pr-4 font-medium">Stock</th>
                    <th className="py-2 pr-4 font-medium">Reorder level</th>
                    <th className="py-2 pr-4 font-medium">Unit cost</th>
                    <th className="py-2 pr-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {ingredients?.map((ing) => {
                    const low = Number(ing.currentStock) <= Number(ing.reorderLevel);
                    return (
                      <tr key={ing.id} className="border-b border-border last:border-0">
                        <td className="py-2 pr-4">{ing.name}</td>
                        <td className={cn('py-2 pr-4', low && 'font-semibold text-destructive')}>
                          {ing.currentStock} {ing.unit} {low && '(low)'}
                        </td>
                        <td className="py-2 pr-4">
                          {ing.reorderLevel} {ing.unit}
                        </td>
                        <td className="py-2 pr-4">${Number(ing.unitCost).toFixed(2)}</td>
                        <td className="py-2 pr-4">
                          <Button variant="outline" size="sm" onClick={() => handleAdjust(ing)}>
                            Adjust
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
