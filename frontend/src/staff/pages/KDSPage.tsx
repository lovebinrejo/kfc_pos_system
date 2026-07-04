import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useKitchenSocket, useSocketEvent } from '@/lib/socket';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';

interface KotItemRow {
  id: string;
  quantity: number;
  status: string;
  orderItem: {
    specialInstructions: string | null;
    product: { name: string };
    variant: { name: string } | null;
  };
}

interface KotRow {
  id: string;
  kotNumber: number;
  status: string;
  createdAt: string;
  order: { orderNumber: string; type: string; table: { code: string } | null };
  items: KotItemRow[];
}

const ITEM_STATUS_FLOW: Record<string, string> = {
  PENDING: 'IN_PROGRESS',
  IN_PROGRESS: 'READY',
  READY: 'SERVED',
};

export default function KDSPage() {
  const queryClient = useQueryClient();

  const { data: queue, refetch } = useQuery({
    queryKey: ['kot-queue'],
    queryFn: async () => (await api.get<KotRow[]>('/kot/queue?station=KITCHEN')).data,
    refetchInterval: 10000,
  });

  const socket = useKitchenSocket('KITCHEN');
  useSocketEvent(socket, 'kot.new', () => refetch());
  useSocketEvent(socket, 'kot.status.updated', () => refetch());

  const advanceItem = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/kot/items/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kot-queue'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update item')),
  });

  const markTicketReady = useMutation({
    mutationFn: (id: string) => api.patch(`/kot/${id}/status`, { status: 'READY' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kot-queue'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update ticket')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Kitchen Display</h2>
        <p className="text-muted-foreground">Live order tickets — updates automatically as orders are fired.</p>
      </div>

      {queue?.length === 0 && <p className="text-sm text-muted-foreground">No active tickets.</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {queue?.map((kot) => (
          <Card key={kot.id} className="border-2">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span>
                  {kot.order.orderNumber} · KOT {kot.kotNumber}
                </span>
                <span className="text-xs font-normal text-muted-foreground">{kot.order.table ? `Table ${kot.order.table.code}` : kot.order.type}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {kot.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 rounded-md border border-border p-2 text-sm">
                  <div>
                    <p className="font-medium">
                      {item.quantity}x {item.orderItem.product.name} {item.orderItem.variant && `(${item.orderItem.variant.name})`}
                    </p>
                    {item.orderItem.specialInstructions && (
                      <p className="text-xs text-muted-foreground">{item.orderItem.specialInstructions}</p>
                    )}
                    <p className="text-xs uppercase text-muted-foreground">{item.status}</p>
                  </div>
                  {ITEM_STATUS_FLOW[item.status] && (
                    <Button size="sm" variant="outline" onClick={() => advanceItem.mutate({ id: item.id, status: ITEM_STATUS_FLOW[item.status] })}>
                      Mark {ITEM_STATUS_FLOW[item.status].toLowerCase().replace('_', ' ')}
                    </Button>
                  )}
                </div>
              ))}
              <Button className="w-full" size="sm" onClick={() => markTicketReady.mutate(kot.id)} disabled={kot.status === 'READY'}>
                Mark whole ticket ready
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
