import { useQuery } from '@tanstack/react-query';
import { Permission } from '@pos/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/apiClient';

interface BranchSummaryRow {
  branchId: string;
  branchName: string;
  ordersToday: number;
  revenueToday: number;
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const canViewAllBranches = useAuthStore((s) => s.hasPermission(Permission.BRANCH_MANAGE));

  const { data: summary } = useQuery({
    queryKey: ['branches', 'summary'],
    queryFn: async () => (await api.get<BranchSummaryRow[]>('/branches/summary')).data,
    enabled: canViewAllBranches,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Welcome back, {user?.name}</h2>
        <p className="text-muted-foreground">Signed in as {user?.role} · Branch ID {user?.branchId}</p>
      </div>

      {canViewAllBranches && summary && summary.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Today across all branches</CardTitle>
            <CardDescription>Orders placed and revenue invoiced today, per branch.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Branch</th>
                    <th className="py-2 pr-4 font-medium">Orders today</th>
                    <th className="py-2 pr-4 font-medium">Revenue today</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map((row) => (
                    <tr key={row.branchId} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{row.branchName}</td>
                      <td className="py-2 pr-4">{row.ordersToday}</td>
                      <td className="py-2 pr-4">${row.revenueToday.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your permissions</CardTitle>
          <CardDescription>Granted via the {user?.role} role, enforced on every API request.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {user?.permissions.map((permission) => (
              <span key={permission} className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                {permission}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
