import { useQuery } from '@tanstack/react-query';
import { Permission } from '@pos/shared';
import { TrendingUp, ShoppingBag, ChefHat, AlertTriangle, Store, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/apiClient';

interface DashboardSummary {
  today: { revenueTotal: number | null; orderCount: number | null };
  live: { pendingKotCount: number; ordersInProgress: number; openShiftCount: number };
  inventory: { lowStockCount: number | null };
}

interface BranchSummaryRow {
  branchId: string;
  branchName: string;
  ordersToday: number;
  revenueToday: number;
}

function KpiCard({
  label,
  value,
  icon: Icon,
  sub,
  alert,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  sub?: string;
  alert?: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between pt-6">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className={`mt-1 text-3xl font-bold tabular-nums ${alert ? 'text-amber-600 dark:text-amber-400' : ''}`}>
            {value}
          </p>
          {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className={`rounded-md p-2 ${alert ? 'bg-amber-500/10' : 'bg-primary/10'}`}>
          <Icon className={`h-5 w-5 ${alert ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`} />
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const canViewAllBranches = useAuthStore((s) => s.hasPermission(Permission.BRANCH_MANAGE));

  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: async () => (await api.get<DashboardSummary>('/dashboard/summary')).data,
    refetchInterval: 60000,
  });

  const { data: branchSummary } = useQuery({
    queryKey: ['branches', 'summary'],
    queryFn: async () => (await api.get<BranchSummaryRow[]>('/branches/summary')).data,
    enabled: canViewAllBranches,
    refetchInterval: 60000,
  });

  const fmt = (n: number) =>
    new Intl.NumberFormat(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);

  const fmtCurrency = (n: number) =>
    new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Welcome back, {user?.name}</h2>
        <p className="text-muted-foreground">
          {user?.role} &middot; {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {summary.today.revenueTotal !== null && (
            <KpiCard
              label="Revenue today"
              value={fmtCurrency(summary.today.revenueTotal)}
              icon={TrendingUp}
            />
          )}
          {summary.today.orderCount !== null && (
            <KpiCard
              label="Orders today"
              value={fmt(summary.today.orderCount)}
              icon={ShoppingBag}
              sub="invoiced"
            />
          )}
          <KpiCard
            label="In progress"
            value={fmt(summary.live.ordersInProgress)}
            icon={Store}
            sub="orders in kitchen"
          />
          <KpiCard
            label="Pending KOTs"
            value={fmt(summary.live.pendingKotCount)}
            icon={ChefHat}
            sub="not yet served"
            alert={summary.live.pendingKotCount > 5}
          />
          <KpiCard
            label="Open shifts"
            value={fmt(summary.live.openShiftCount)}
            icon={Clock}
            sub="at this branch"
          />
          {summary.inventory.lowStockCount !== null && (
            <KpiCard
              label="Low stock"
              value={fmt(summary.inventory.lowStockCount)}
              icon={AlertTriangle}
              sub="ingredients"
              alert={summary.inventory.lowStockCount > 0}
            />
          )}
        </div>
      )}

      {canViewAllBranches && branchSummary && branchSummary.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Today across all branches</CardTitle>
            <CardDescription>Orders invoiced and revenue by branch today.</CardDescription>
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
                  {branchSummary.map((row) => (
                    <tr key={row.branchId} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4 font-medium">{row.branchName}</td>
                      <td className="py-2 pr-4">{row.ordersToday}</td>
                      <td className="py-2 pr-4">{fmtCurrency(row.revenueToday)}</td>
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
          <CardDescription>Granted via the {user?.role} role.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {user?.permissions.map((permission) => (
              <span
                key={permission}
                className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
              >
                {permission}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
