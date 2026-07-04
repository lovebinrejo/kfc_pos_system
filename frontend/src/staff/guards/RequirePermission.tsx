import type { ReactNode } from 'react';
import { useAuthStore } from '@/stores/authStore';

export function RequirePermission({ permission, children }: { permission: string; children: ReactNode }) {
  const hasPermission = useAuthStore((s) => s.hasPermission(permission));

  if (!hasPermission) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center text-muted-foreground">
        <p className="text-lg font-medium text-foreground">Access restricted</p>
        <p className="text-sm">Your role doesn&apos;t have the <code className="rounded bg-muted px-1">{permission}</code> permission.</p>
      </div>
    );
  }

  return <>{children}</>;
}
