import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createRoleSchema, type CreateRoleInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PermissionRow {
  id: string;
  code: string;
  description: string | null;
}

interface RoleRow {
  id: string;
  name: string;
  description: string | null;
  rolePermissions: { permission: { id: string; code: string } }[];
}

export default function RolesPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  const { data: roles, isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get<RoleRow[]>('/roles')).data,
  });

  const { data: allPermissions } = useQuery({
    queryKey: ['roles', 'permissions'],
    queryFn: async () => (await api.get<PermissionRow[]>('/roles/permissions')).data,
  });

  const form = useForm<CreateRoleInput>({ resolver: zodResolver(createRoleSchema) });

  const createRole = useMutation({
    mutationFn: (values: CreateRoleInput) => api.post('/roles', values),
    onSuccess: () => {
      toast.success('Role created');
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      form.reset();
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create role')),
  });

  const setPermissions = useMutation({
    mutationFn: ({ id, codes }: { id: string; codes: string[] }) =>
      api.put(`/roles/${id}/permissions`, { permissionCodes: codes }),
    onSuccess: () => {
      toast.success('Permissions saved');
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setEditingRoleId(null);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not save permissions')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Roles &amp; Permissions</h2>
        <p className="text-muted-foreground">
          Define staff roles and control exactly which permissions each role grants.
        </p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Roles</CardTitle>
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'Add role'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showForm && (
            <form
              onSubmit={form.handleSubmit((values) => createRole.mutate(values))}
              className="space-y-3 rounded-md border border-border p-3"
            >
              <div className="flex items-start gap-3">
                <div className="flex-1 space-y-1.5">
                  <Label>Role name</Label>
                  <Input {...form.register('name')} placeholder="e.g. Supervisor" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <Label>Description</Label>
                  <Input {...form.register('description')} placeholder="Optional description" />
                </div>
              </div>
              <Button type="submit" disabled={createRole.isPending}>
                Create role
              </Button>
            </form>
          )}

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <div className="space-y-4">
              {roles?.map((role) => {
                const isEditing = editingRoleId === role.id;
                const grantedCodes = new Set(role.rolePermissions.map((rp) => rp.permission.code));

                return (
                  <div key={role.id} className="rounded-md border border-border p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{role.name}</p>
                        {role.description && (
                          <p className="text-xs text-muted-foreground">{role.description}</p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingRoleId(isEditing ? null : role.id)}
                      >
                        {isEditing ? 'Cancel' : 'Edit permissions'}
                      </Button>
                    </div>

                    {!isEditing && (
                      <div className="flex flex-wrap gap-1.5">
                        {role.rolePermissions.length === 0 ? (
                          <span className="text-xs text-muted-foreground">No permissions granted</span>
                        ) : (
                          role.rolePermissions.map((rp) => (
                            <span
                              key={rp.permission.code}
                              className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                            >
                              {rp.permission.code}
                            </span>
                          ))
                        )}
                      </div>
                    )}

                    {isEditing && allPermissions && (
                      <PermissionEditor
                        roleId={role.id}
                        allPermissions={allPermissions}
                        initialCodes={grantedCodes}
                        isPending={setPermissions.isPending}
                        onSave={(codes) => setPermissions.mutate({ id: role.id, codes })}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PermissionEditor({
  roleId,
  allPermissions,
  initialCodes,
  isPending,
  onSave,
}: {
  roleId: string;
  allPermissions: PermissionRow[];
  initialCodes: Set<string>;
  isPending: boolean;
  onSave: (codes: string[]) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set(initialCodes));

  const toggle = (code: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  // Suppress the roleId lint warning — it's used as a React key externally
  void roleId;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {allPermissions.map((p) => (
          <label key={p.code} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-accent">
            <input
              type="checkbox"
              checked={selected.has(p.code)}
              onChange={() => toggle(p.code)}
              className="h-3.5 w-3.5"
            />
            <span className="font-mono">{p.code}</span>
          </label>
        ))}
      </div>
      <Button size="sm" disabled={isPending} onClick={() => onSave([...selected])}>
        Save permissions
      </Button>
    </div>
  );
}
