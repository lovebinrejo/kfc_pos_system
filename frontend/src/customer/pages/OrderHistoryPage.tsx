import { useQuery } from '@tanstack/react-query';
import { customerApi } from '@/lib/customerApiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  type: string;
  grandTotal: string;
  createdAt: string;
  items: { id: string; quantity: number; product: { name: string } }[];
  invoices: { invoiceNumber: string; grandTotal: string; status: string }[];
}

export default function OrderHistoryPage() {
  const { data: orders, isLoading } = useQuery({
    queryKey: ['customer-orders'],
    queryFn: async () => (await customerApi.get<OrderRow[]>('/customer/orders')).data,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Order history</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : orders?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No orders yet.</p>
        ) : (
          orders?.map((order) => (
            <div key={order.id} className="rounded-md border border-border p-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">
                  {order.orderNumber} · {order.type}
                </p>
                <span className="text-xs uppercase text-muted-foreground">{order.status}</span>
              </div>
              <p className="text-sm text-muted-foreground">{new Date(order.createdAt).toLocaleString()}</p>
              <ul className="mt-1 text-sm">
                {order.items.map((item) => (
                  <li key={item.id}>
                    {item.quantity}x {item.product.name}
                  </li>
                ))}
              </ul>
              <p className="mt-1 font-semibold">${Number(order.grandTotal).toFixed(2)}</p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
