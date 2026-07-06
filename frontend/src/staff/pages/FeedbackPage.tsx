import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Star } from 'lucide-react';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface FeedbackRow {
  id: string;
  rating: number;
  comment: string | null;
  response: string | null;
  createdAt: string;
  order: { orderNumber: string; type: string };
  customer: { name: string; phone: string } | null;
  respondedBy: { name: string } | null;
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-4 w-4 ${n <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground'}`} />
      ))}
    </span>
  );
}

export default function FeedbackPage() {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const { data: feedback, isLoading } = useQuery({
    queryKey: ['feedback'],
    queryFn: async () => (await api.get<FeedbackRow[]>('/feedback')).data,
  });

  const respond = useMutation({
    mutationFn: ({ id, response }: { id: string; response: string }) => api.post(`/feedback/${id}/respond`, { response }),
    onSuccess: () => {
      toast.success('Response sent');
      queryClient.invalidateQueries({ queryKey: ['feedback'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not send response')),
  });

  const averageRating = feedback?.length ? (feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1) : '—';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Customer Feedback</h2>
        <p className="text-muted-foreground">Feedback left by customers on completed orders. Average rating: {averageRating}</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : feedback?.length === 0 ? (
        <p className="text-sm text-muted-foreground">No feedback yet.</p>
      ) : (
        <div className="space-y-3">
          {feedback?.map((f) => (
            <Card key={f.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-3 text-base">
                  <Stars rating={f.rating} />
                  <span className="text-sm font-normal text-muted-foreground">
                    {f.order.orderNumber} · {f.customer?.name ?? 'Guest'} · {new Date(f.createdAt).toLocaleString()}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {f.comment && <p className="text-sm">{f.comment}</p>}
                {f.response ? (
                  <p className="rounded-md bg-muted p-2 text-sm">
                    <span className="font-medium">Response{f.respondedBy ? ` from ${f.respondedBy.name}` : ''}:</span> {f.response}
                  </p>
                ) : (
                  <div className="flex items-end gap-2">
                    <Input
                      placeholder="Write a response..."
                      value={drafts[f.id] ?? ''}
                      onChange={(e) => setDrafts((d) => ({ ...d, [f.id]: e.target.value }))}
                    />
                    <Button
                      size="sm"
                      disabled={!drafts[f.id]?.trim() || respond.isPending}
                      onClick={() => respond.mutate({ id: f.id, response: drafts[f.id] })}
                    >
                      Respond
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
