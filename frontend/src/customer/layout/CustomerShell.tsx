import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { UtensilsCrossed, Star, Tag, History, User, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { NotificationBell } from '@/components/NotificationBell';
import { useCustomerAuthStore } from '@/stores/customerAuthStore';
import { customerApi } from '@/lib/customerApiClient';

const navItems = [
  { to: '/order/menu', label: 'Menu', icon: UtensilsCrossed },
  { to: '/order/loyalty', label: 'Loyalty', icon: Star },
  { to: '/order/offers', label: 'Offers', icon: Tag },
  { to: '/order/history', label: 'Order History', icon: History },
  { to: '/order/profile', label: 'Profile', icon: User },
];

export function CustomerShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const customer = useCustomerAuthStore((s) => s.customer);
  const clearSession = useCustomerAuthStore((s) => s.clearSession);

  const handleLogout = () => {
    clearSession();
    navigate('/order/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold">KFC POS System</h1>
            <p className="text-xs text-muted-foreground">Hi, {customer?.name}</p>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell client={customerApi} basePath="/customer/notifications" queryKeyPrefix="customer-notifications" />
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 pb-2">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-3xl p-4">{children}</main>
    </div>
  );
}
