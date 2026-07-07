import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  LogOut,
  LayoutGrid,
  Percent,
  SlidersHorizontal,
  UtensilsCrossed,
  ShoppingCart,
  Grid3x3,
  ChefHat,
  Wallet,
  Wheat,
  Truck,
  ClipboardList,
  ArrowLeftRight,
  Tag,
  Star,
  Gift,
  Megaphone,
  Contact,
  FileText,
  Undo2,
  Clock,
  Receipt,
  BookOpenCheck,
  Building2,
  BarChart3,
  MessageSquareText,
  ScrollText,
  Monitor,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { NotificationBell } from '@/components/NotificationBell';
import { BranchSwitcher } from '@/components/BranchSwitcher';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/apiClient';

const navItems = [
  { to: '/staff/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/staff/pos', label: 'POS', icon: ShoppingCart },
  { to: '/staff/tables', label: 'Tables', icon: Grid3x3 },
  { to: '/staff/kds', label: 'Kitchen Display', icon: ChefHat },
  { to: '/staff/cash-desk', label: 'Cash Desk', icon: Wallet },
  { to: '/staff/products', label: 'Products', icon: UtensilsCrossed },
  { to: '/staff/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/staff/modifier-groups', label: 'Modifier Groups', icon: SlidersHorizontal },
  { to: '/staff/tax-groups', label: 'Tax Groups', icon: Percent },
  { to: '/staff/ingredients', label: 'Ingredients', icon: Wheat },
  { to: '/staff/purchasing', label: 'Purchasing', icon: Truck },
  { to: '/staff/stock-audits', label: 'Stock Audits', icon: ClipboardList },
  { to: '/staff/stock-transfers', label: 'Warehouse Transfers', icon: ArrowLeftRight },
  { to: '/staff/discounts', label: 'Discounts', icon: Tag },
  { to: '/staff/loyalty-tiers', label: 'Loyalty Tiers', icon: Star },
  { to: '/staff/gift-cards', label: 'Gift Cards', icon: Gift },
  { to: '/staff/quotations', label: 'Quotations', icon: FileText },
  { to: '/staff/returns', label: 'Returns & Exchanges', icon: Undo2 },
  { to: '/staff/segments', label: 'Segments', icon: Contact },
  { to: '/staff/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/staff/attendance', label: 'Attendance', icon: Clock },
  { to: '/staff/expenses', label: 'Expenses', icon: Receipt },
  { to: '/staff/accounting-ledger', label: 'Accounting Ledger', icon: BookOpenCheck },
  { to: '/staff/terminals', label: 'Terminals', icon: Monitor },
  { to: '/staff/branches', label: 'Branches', icon: Building2 },
  { to: '/staff/roles', label: 'Roles & Permissions', icon: ShieldCheck },
  { to: '/staff/reports', label: 'Reports', icon: BarChart3 },
  { to: '/staff/feedback', label: 'Feedback', icon: MessageSquareText },
  { to: '/staff/audit-log', label: 'Audit Log', icon: ScrollText },
  { to: '/staff/team', label: 'Team', icon: Users },
];

export function StaffShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);

  const handleLogout = async () => {
    try {
      await api.post('/auth/staff/logout');
    } finally {
      clearSession();
      navigate('/staff/login', { replace: true });
    }
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="flex w-64 flex-col border-r border-border bg-card">
        <div className="border-b border-border px-6 py-5">
          <h1 className="text-lg font-bold">KFC POS System</h1>
          <p className="text-xs text-muted-foreground">Operations Console</p>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-border p-3">
          <div className="mb-2 px-3">
            <p className="truncate text-sm font-medium">{user?.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.role} · {user?.employeeCode}</p>
          </div>
          <Button variant="ghost" className="w-full justify-start gap-3" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        </div>
      </aside>
      <div className="flex flex-1 flex-col overflow-y-auto">
        <header className="flex items-center justify-end gap-4 border-b border-border bg-card px-8 py-3">
          <BranchSwitcher />
          <NotificationBell client={api} basePath="/notifications" queryKeyPrefix="staff-notifications" />
        </header>
        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
}
