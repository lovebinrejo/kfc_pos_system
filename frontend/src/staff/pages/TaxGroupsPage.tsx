import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { createTaxGroupSchema, type CreateTaxGroupInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface TaxGroupRow {
  id: string;
  name: string;
  components: { id: string; name: string; ratePercent: string }[];
}

export default function TaxGroupsPage() {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: taxGroups, isLoading } = useQuery({
    queryKey: ['tax-groups'],
    queryFn: async () => (await api.get<TaxGroupRow[]>('/tax-groups')).data,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTaxGroupInput>({
    resolver: zodResolver(createTaxGroupSchema),
    defaultValues: { name: '', components: [{ name: 'GST', ratePercent: 5 }] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'components' });

  const createTaxGroup = useMutation({
    mutationFn: (values: CreateTaxGroupInput) => api.post('/tax-groups', values),
    onSuccess: () => {
      toast.success('Tax group created');
      queryClient.invalidateQueries({ queryKey: ['tax-groups'] });
      reset({ name: '', components: [{ name: 'GST', ratePercent: 5 }] });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create tax group')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Tax Groups</h2>
          <p className="text-muted-foreground">Tax rates applied to products at billing time.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add tax group'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New tax group</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createTaxGroup.mutate(values))} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" placeholder="GST 5%" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Components</Label>
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <Input placeholder="CGST" {...register(`components.${index}.name`)} />
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Rate %"
                      className="w-28"
                      {...register(`components.${index}.ratePercent`, { valueAsNumber: true })}
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', ratePercent: 0 })}>
                  <Plus className="h-4 w-4" /> Add component
                </Button>
              </div>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create tax group'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All tax groups</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-4">
              {taxGroups?.map((tg) => (
                <div key={tg.id} className="rounded-md border border-border p-3">
                  <p className="font-medium">{tg.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {tg.components.map((c) => `${c.name} ${c.ratePercent}%`).join(' + ')}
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
