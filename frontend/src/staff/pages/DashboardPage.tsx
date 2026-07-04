import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/authStore';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Welcome back, {user?.name}</h2>
        <p className="text-muted-foreground">Signed in as {user?.role} · Branch ID {user?.branchId}</p>
      </div>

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

      <Card>
        <CardHeader>
          <CardTitle>Foundation is live</CardTitle>
          <CardDescription>Phase 0 of the build: auth, RBAC, and the full data model are wired end-to-end.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Catalog, POS/billing, KOT, tables, inventory, loyalty, and the remaining modules land in the phases that follow.
        </CardContent>
      </Card>
    </div>
  );
}
