import { useEffect } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { setRecipeSchema, type SetRecipeInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { zodResolver } from '@hookform/resolvers/zod';

interface IngredientOption {
  id: string;
  name: string;
  unit: string;
}

interface RecipeItemRow {
  ingredientId: string;
  quantityRequired: string;
  unit: string;
}

export function RecipeDialog({ productId, onSaved }: { productId: string; onSaved: () => void }) {
  const queryClient = useQueryClient();

  const { data: ingredients } = useQuery({
    queryKey: ['ingredients'],
    queryFn: async () => (await api.get<IngredientOption[]>('/ingredients')).data,
  });

  const { data: recipe } = useQuery({
    queryKey: ['recipe', productId],
    queryFn: async () => (await api.get<RecipeItemRow[]>(`/products/${productId}/recipe`)).data,
  });

  const { register, control, handleSubmit, reset } = useForm<SetRecipeInput>({
    resolver: zodResolver(setRecipeSchema),
    defaultValues: { items: [] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  useEffect(() => {
    if (recipe) {
      reset({ items: recipe.map((r) => ({ ingredientId: r.ingredientId, quantityRequired: Number(r.quantityRequired), unit: r.unit })) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipe]);

  const saveRecipe = useMutation({
    mutationFn: (values: SetRecipeInput) => api.post(`/products/${productId}/recipe`, values),
    onSuccess: () => {
      toast.success('Recipe saved');
      queryClient.invalidateQueries({ queryKey: ['recipe', productId] });
      onSaved();
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not save recipe')),
  });

  return (
    <form onSubmit={handleSubmit((values) => saveRecipe.mutate(values))} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Ingredients consumed per unit sold. Only used if the product's "tracks inventory" flag is on.
      </p>
      <div className="space-y-2">
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-center gap-2">
            <select
              className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
              {...register(`items.${index}.ingredientId`)}
            >
              <option value="">Select ingredient...</option>
              {ingredients?.map((ing) => (
                <option key={ing.id} value={ing.id}>
                  {ing.name} ({ing.unit})
                </option>
              ))}
            </select>
            <Input
              type="number"
              step="0.001"
              placeholder="Qty"
              className="w-24"
              {...register(`items.${index}.quantityRequired`, { valueAsNumber: true })}
            />
            <Input placeholder="Unit" className="w-20" {...register(`items.${index}.unit`)} />
            <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => append({ ingredientId: '', quantityRequired: 0, unit: '' })}>
          <Plus className="h-4 w-4" /> Add ingredient
        </Button>
      </div>
      <Button type="submit" className="w-full">
        Save recipe
      </Button>
    </form>
  );
}
