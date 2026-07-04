import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useCustomerAuthStore } from '@/stores/customerAuthStore';

export function RequireCustomerAuth({ children }: { children: ReactNode }) {
  const customer = useCustomerAuthStore((s) => s.customer);
  if (!customer) return <Navigate to="/order/login" replace />;
  return <>{children}</>;
}
