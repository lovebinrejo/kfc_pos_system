import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { createModifierGroupSchema, type CreateModifierGroupInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ModifierGroupRow {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  isRequired: boolean;
  options: { id: string; name: string; priceDelta: string }[];
}

export default function ModifierGroupsPage() {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: modifierGroups, isLoading } = useQuery({
    queryKey: ['modifier-groups'],
    queryFn: async () => (await api.get<ModifierGroupRow[]>('/modifier-groups')).data,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateModifierGroupInput>({
    resolver: zodResolver(createModifierGroupSchema),
    defaultValues: { name: '', minSelect: 0, maxSelect: 1, isRequired: false, options: [{ name: '', priceDelta: 0 }] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'options' });

  const createModifierGroup = useMutation({
    mutationFn: (values: CreateModifierGroupInput) => api.post('/modifier-groups', values),
    onSuccess: () => {
      toast.success('Modifier group created');
      queryClient.invalidateQueries({ queryKey: ['modifier-groups'] });
      reset({ name: '', minSelect: 0, maxSelect: 1, isRequired: false, options: [{ name: '', priceDelta: 0 }] });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create modifier group')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Modifier Groups</h2>
          <p className="text-muted-foreground">Add-on choices attached to products (e.g. spice level, size).</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add modifier group'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New modifier group</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createModifierGroup.mutate(values))} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" placeholder="Spice Level" {...register('name')} />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="minSelect">Min select</Label>
                  <Input id="minSelect" type="number" {...register('minSelect', { valueAsNumber: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="maxSelect">Max select</Label>
                  <Input id="maxSelect" type="number" {...register('maxSelect', { valueAsNumber: true })} />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" {...register('isRequired')} />
                Required (customer must choose one)
              </label>

              <div className="space-y-2">
                <Label>Options</Label>
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <Input placeholder="Option name" {...register(`options.${index}.name`)} />
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Price delta"
                      className="w-32"
                      {...register(`options.${index}.priceDelta`, { valueAsNumber: true })}
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', priceDelta: 0 })}>
                  <Plus className="h-4 w-4" /> Add option
                </Button>
              </div>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create modifier group'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All modifier groups</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-4">
              {modifierGroups?.map((mg) => (
                <div key={mg.id} className="rounded-md border border-border p-3">
                  <p className="font-medium">
                    {mg.name} {mg.isRequired && <span className="text-xs text-muted-foreground">(required)</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {mg.options.map((o) => `${o.name} (+${o.priceDelta})`).join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
