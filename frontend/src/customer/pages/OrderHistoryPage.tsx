import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Star } from 'lucide-react';
import { customerApi } from '@/lib/customerApiClient';
import { extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

interface FeedbackRow {
  id: string;
  orderId: string;
  rating: number;
  comment: string | null;
  response: string | null;
}

function FeedbackSection({ order }: { order: OrderRow }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const { data: myFeedback } = useQuery({
    queryKey: ['customer-feedback'],
    queryFn: async () => (await customerApi.get<FeedbackRow[]>('/customer/feedback')).data,
  });

  const existing = myFeedback?.find((f) => f.orderId === order.id);

  const submit = useMutation({
    mutationFn: () => customerApi.post('/customer/feedback', { orderId: order.id, rating, comment: comment || undefined }),
    onSuccess: () => {
      toast.success('Thanks for your feedback!');
      queryClient.invalidateQueries({ queryKey: ['customer-feedback'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not submit feedback')),
  });

  if (order.status !== 'COMPLETED') return null;

  if (existing) {
    return (
      <div className="mt-2 border-t border-border pt-2 text-sm">
        <span className="inline-flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} className={`h-4 w-4 ${n <= existing.rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground'}`} />
          ))}
        </span>
        {existing.response && <p className="mt-1 text-muted-foreground">Response: {existing.response}</p>}
      </div>
    );
  }

  return (
    <div className="mt-2 flex items-end gap-2 border-t border-border pt-2">
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)}>
            <Star className={`h-4 w-4 ${n <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground'}`} />
          </button>
        ))}
      </span>
      <Input placeholder="Leave a comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} className="h-8" />
      <Button size="sm" disabled={submit.isPending} onClick={() => submit.mutate()}>
        Submit
      </Button>
    </div>
  );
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
              <FeedbackSection order={order} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
