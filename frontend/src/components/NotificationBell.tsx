import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { cn } from '@/lib/utils';

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  status: string;
  createdAt: string;
}

interface NotificationBellProps {
  client: AxiosInstance;
  basePath: string;
  queryKeyPrefix: string;
}

export function NotificationBell({ client, basePath, queryKeyPrefix }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: unreadCount } = useQuery({
    queryKey: [queryKeyPrefix, 'unread-count'],
    queryFn: async () => (await client.get<{ count: number }>(`${basePath}/unread-count`)).data.count,
    refetchInterval: 30000,
  });

  const { data: notifications } = useQuery({
    queryKey: [queryKeyPrefix, 'list'],
    queryFn: async () => (await client.get<NotificationRow[]>(basePath)).data,
    enabled: open,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => client.patch(`${basePath}/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [queryKeyPrefix] }),
  });

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {!!unreadCount && unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-80 rounded-md border border-border bg-card shadow-lg">
            <div className="border-b border-border px-3 py-2 text-sm font-medium">Notifications</div>
            <div className="max-h-96 overflow-y-auto">
              {notifications?.length ? (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => n.status !== 'READ' && markRead.mutate(n.id)}
                    className={cn(
                      'block w-full border-b border-border px-3 py-2 text-left last:border-0 hover:bg-accent',
                      n.status !== 'READ' && 'bg-accent/40',
                    )}
                  >
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground">{n.body}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</p>
                  </button>
                ))
              ) : (
                <p className="px-3 py-4 text-center text-sm text-muted-foreground">No notifications</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
