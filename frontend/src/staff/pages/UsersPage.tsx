import { Fragment, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createUserSchema, Permission, type CreateUserInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface UserRow {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  isActive: boolean;
  role: { id: string; name: string };
  branch: { id: string; name: string };
}

interface RoleRow {
  id: string;
  name: string;
}

interface BranchOption {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

interface BranchAccessRow {
  branchId: string;
  branch: { id: string; name: string };
}

function BranchAccessManager({ user, allBranches }: { user: UserRow; allBranches: BranchOption[] }) {
  const queryClient = useQueryClient();

  const { data: access, isLoading } = useQuery({
    queryKey: ['users', user.id, 'branch-access'],
    queryFn: async () => (await api.get<BranchAccessRow[]>(`/users/${user.id}/branch-access`)).data,
  });

  const grant = useMutation({
    mutationFn: (branchId: string) => api.post(`/users/${user.id}/branch-access`, { branchId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users', user.id, 'branch-access'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not grant branch access')),
  });

  const revoke = useMutation({
    mutationFn: (branchId: string) => api.delete(`/users/${user.id}/branch-access/${branchId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users', user.id, 'branch-access'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not revoke branch access')),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading branch access...</p>;

  const grantedBranchIds = new Set(access?.map((a) => a.branchId));

  return (
    <div className="flex flex-wrap gap-3 rounded-md border border-border bg-muted/30 p-3">
      {allBranches
        .filter((b) => b.isActive && b.id !== user.branch.id)
        .map((b) => {
          const granted = grantedBranchIds.has(b.id);
          return (
            <label key={b.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={granted}
                onChange={() => (granted ? revoke.mutate(b.id) : grant.mutate(b.id))}
                disabled={grant.isPending || revoke.isPending}
              />
              {b.name} ({b.code})
            </label>
          );
        })}
      {allBranches.filter((b) => b.isActive && b.id !== user.branch.id).length === 0 && (
        <p className="text-sm text-muted-foreground">No other active branches to grant access to.</p>
      )}
    </div>
  );
}

export default function UsersPage() {
  const [showForm, setShowForm] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const branchId = useAuthStore((s) => s.user?.branchId);
  const canManageBranches = useAuthStore((s) => s.hasPermission(Permission.BRANCH_MANAGE));

  const { data: allBranches } = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: async () => (await api.get<BranchOption[]>('/branches')).data,
    enabled: canManageBranches,
  });

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<UserRow[]>('/users')).data,
  });

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get<RoleRow[]>('/users/roles')).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserInput>({ resolver: zodResolver(createUserSchema), defaultValues: { branchId } });

  const createUser = useMutation({
    mutationFn: (values: CreateUserInput) => api.post('/users', values),
    onSuccess: () => {
      toast.success('User created');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      reset({ branchId });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create user')),
  });

  const updateUser = useMutation({
    mutationFn: ({ id, ...values }: { id: string; isActive?: boolean; roleId?: string }) => api.patch(`/users/${id}`, values),
    onSuccess: () => {
      toast.success('User updated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update user')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Team</h2>
          <p className="text-muted-foreground">Staff accounts and roles for this branch.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add staff member'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New staff member</CardTitle>
            <CardDescription>Creates a login (email/password) and an optional POS PIN.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((values) => createUser.mutate(values))}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <input type="hidden" {...register('branchId')} />
              <div className="space-y-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" {...register('name')} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="employeeCode">Employee code</Label>
                <Input id="employeeCode" {...register('employeeCode')} />
                {errors.employeeCode && <p className="text-xs text-destructive">{errors.employeeCode.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register('email')} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" {...register('password')} />
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pin">POS PIN (optional)</Label>
                <Input id="pin" inputMode="numeric" {...register('pin')} />
                {errors.pin && <p className="text-xs text-destructive">{errors.pin.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="roleId">Role</Label>
                <select
                  id="roleId"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...register('roleId')}
                >
                  <option value="">Select a role...</option>
                  {roles?.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                {errors.roleId && <p className="text-xs text-destructive">{errors.roleId.message}</p>}
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create staff member'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All staff</CardTitle>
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
                    <th className="py-2 pr-4 font-medium">Employee code</th>
                    <th className="py-2 pr-4 font-medium">Email</th>
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {users?.map((u) => (
                    <Fragment key={u.id}>
                    <tr className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{u.name}</td>
                      <td className="py-2 pr-4">{u.employeeCode}</td>
                      <td className="py-2 pr-4">{u.email}</td>
                      <td className="py-2 pr-4">
                        <select
                          className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                          value={u.role.id}
                          onChange={(e) => updateUser.mutate({ id: u.id, roleId: e.target.value })}
                        >
                          {roles?.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pr-4">{u.isActive ? 'Active' : 'Inactive'}</td>
                      <td className="py-2 pr-4">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant={u.isActive ? 'destructive' : 'outline'}
                            onClick={() => updateUser.mutate({ id: u.id, isActive: !u.isActive })}
                            disabled={updateUser.isPending}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                          {canManageBranches && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setExpandedUserId((v) => (v === u.id ? null : u.id))}
                            >
                              Branch access
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedUserId === u.id && allBranches && (
                      <tr>
                        <td colSpan={6} className="py-2">
                          <BranchAccessManager user={u} allBranches={allBranches} />
                        </td>
                      </tr>
                    )}
                    </Fragment>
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
