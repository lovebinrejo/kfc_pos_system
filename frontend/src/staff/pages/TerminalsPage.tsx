import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createTerminalSchema, type CreateTerminalInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface BranchOption {
  id: string;
  name: string;
}

interface TerminalRow {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  branch: { id: string; name: string };
}

export default function TerminalsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);

  const { data: terminals, isLoading } = useQuery({
    queryKey: ['terminals', 'all'],
    queryFn: async () => (await api.get<TerminalRow[]>('/terminals/all')).data,
  });

  const { data: branches } = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: async () => (await api.get<BranchOption[]>('/branches')).data,
  });

  const form = useForm<CreateTerminalInput>({ resolver: zodResolver(createTerminalSchema) });

  const createTerminal = useMutation({
    mutationFn: (values: CreateTerminalInput) => api.post('/terminals', values),
    onSuccess: () => {
      toast.success('Terminal created');
      queryClient.invalidateQueries({ queryKey: ['terminals'] });
      form.reset();
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create terminal')),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/terminals/${id}`, { isActive }),
    onSuccess: () => {
      toast.success('Terminal updated');
      queryClient.invalidateQueries({ queryKey: ['terminals'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update terminal')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Terminals</h2>
        <p className="text-muted-foreground">Manage POS terminals per branch. Each terminal corresponds to a physical cash-desk or kiosk.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>All terminals</CardTitle>
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'Add terminal'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showForm && (
            <form
              onSubmit={form.handleSubmit((values) => createTerminal.mutate(values))}
              className="space-y-3 rounded-md border border-border p-3"
            >
              <div className="space-y-1.5">
                <Label>Branch</Label>
                <select
                  {...form.register('branchId')}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select branch…</option>
                  {branches?.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                {form.formState.errors.branchId && (
                  <p className="text-xs text-destructive">{form.formState.errors.branchId.message}</p>
                )}
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-1 space-y-1.5">
                  <Label>Name</Label>
                  <Input {...form.register('name')} placeholder="Terminal 1" />
                </div>
                <div className="w-28 space-y-1.5">
                  <Label>Code</Label>
                  <Input {...form.register('code')} placeholder="T1" />
                </div>
              </div>
              <Button type="submit" disabled={createTerminal.isPending}>
                Create terminal
              </Button>
            </form>
          )}

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Code</th>
                    <th className="py-2 pr-4 font-medium">Branch</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {terminals?.map((t) => (
                    <tr key={t.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{t.name}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{t.code}</td>
                      <td className="py-2 pr-4">{t.branch.name}</td>
                      <td className="py-2 pr-4">
                        <span className={t.isActive ? 'text-green-600' : 'text-muted-foreground'}>
                          {t.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-2 pr-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleActive.mutate({ id: t.id, isActive: !t.isActive })}
                          disabled={toggleActive.isPending}
                        >
                          {t.isActive ? 'Deactivate' : 'Activate'}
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
