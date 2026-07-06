import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createBranchSchema, type CreateBranchInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface BranchRow {
  id: string;
  name: string;
  code: string;
  address: string | null;
  timezone: string;
  currency: string;
  isActive: boolean;
}

export default function BranchesPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const { data: branches, isLoading } = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: async () => (await api.get<BranchRow[]>('/branches')).data,
  });

  const form = useForm<CreateBranchInput>({ resolver: zodResolver(createBranchSchema) });

  const createBranch = useMutation({
    mutationFn: (values: CreateBranchInput) => api.post('/branches', values),
    onSuccess: () => {
      toast.success('Branch created');
      queryClient.invalidateQueries({ queryKey: ['branches'] });
      form.reset();
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create branch')),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/branches/${id}`, { isActive }),
    onSuccess: () => {
      toast.success('Branch updated');
      queryClient.invalidateQueries({ queryKey: ['branches'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update branch')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Branches</h2>
        <p className="text-muted-foreground">Manage restaurant branches and commissaries; grant staff access to branches under Team.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>All branches</CardTitle>
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'Add branch'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showForm && (
            <form onSubmit={form.handleSubmit((values) => createBranch.mutate(values))} className="space-y-3 rounded-md border border-border p-3">
              <div className="flex items-center gap-3">
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input {...form.register('name')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Code</Label>
                  <Input className="w-28" {...form.register('code')} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Address</Label>
                <Input {...form.register('address')} />
              </div>
              <div className="flex items-center gap-3">
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <Input placeholder="Asia/Kolkata" {...form.register('timezone')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Input placeholder="INR" className="w-24" {...form.register('currency')} />
                </div>
              </div>
              <Button type="submit" disabled={createBranch.isPending}>
                Create branch
              </Button>
            </form>
          )}

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Code</th>
                    <th className="py-2 pr-4 font-medium">Address</th>
                    <th className="py-2 pr-4 font-medium">Currency</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {branches?.map((b) => (
                    <tr key={b.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{b.name}</td>
                      <td className="py-2 pr-4">{b.code}</td>
                      <td className="py-2 pr-4">{b.address ?? '—'}</td>
                      <td className="py-2 pr-4">{b.currency}</td>
                      <td className="py-2 pr-4">{b.isActive ? 'Active' : 'Inactive'}</td>
                      <td className="py-2 pr-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleActive.mutate({ id: b.id, isActive: !b.isActive })}
                          disabled={toggleActive.isPending}
                        >
                          {b.isActive ? 'Deactivate' : 'Activate'}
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
