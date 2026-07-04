import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Decision = 'RESTOCK' | 'WASTE';

interface OrderItemRow {
  id: string;
  quantity: number;
  unitPrice: string;
  product: { name: string };
  variant: { name: string } | null;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  grandTotal: string;
  items: OrderItemRow[];
}

interface ReturnItemRow {
  id: string;
  orderItemId: string;
  quantity: number;
  decision: Decision;
  amount: string;
  orderItem: { product: { name: string } };
}

interface ReturnRow {
  id: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  order: { orderNumber: string };
  invoice: { invoiceNumber: string };
  items: ReturnItemRow[];
  refund: { amount: string } | null;
  exchange: { replacementOrderId: string } | null;
  createdAt: string;
}

const STATUS_STYLES: Record<ReturnRow['status'], string> = {
  PENDING: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  APPROVED: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  REJECTED: 'bg-destructive/10 text-destructive',
};

export default function ReturnsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [reason, setReason] = useState('');
  const [lineQuantities, setLineQuantities] = useState<Record<string, string>>({});
  const [lineDecisions, setLineDecisions] = useState<Record<string, Decision>>({});
  const [officerFor, setOfficerFor] = useState<string | null>(null);
  const [officerCode, setOfficerCode] = useState('');
  const [officerPin, setOfficerPin] = useState('');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [exchangeOrderIds, setExchangeOrderIds] = useState<Record<string, string>>({});

  const { data: returns, isLoading } = useQuery({
    queryKey: ['returns'],
    queryFn: async () => (await api.get<ReturnRow[]>('/returns')).data,
  });
  const { data: completedOrders } = useQuery({
    queryKey: ['orders', 'COMPLETED'],
    queryFn: async () => (await api.get<OrderRow[]>('/orders?status=COMPLETED')).data,
  });
  const { data: allOrders } = useQuery({
    queryKey: ['orders', 'all'],
    queryFn: async () => (await api.get<OrderRow[]>('/orders')).data,
  });

  const selectedOrder = completedOrders?.find((o) => o.id === selectedOrderId);

  const createReturn = useMutation({
    mutationFn: () =>
      api.post('/returns', {
        orderId: selectedOrderId,
        reason,
        items: Object.entries(lineQuantities)
          .filter(([, v]) => Number(v) > 0)
          .map(([orderItemId, v]) => ({
            orderItemId,
            quantity: Number(v),
            decision: lineDecisions[orderItemId] ?? 'RESTOCK',
          })),
      }),
    onSuccess: () => {
      toast.success('Return recorded — pending approval');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      setShowForm(false);
      setSelectedOrderId('');
      setReason('');
      setLineQuantities({});
      setLineDecisions({});
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create return')),
  });

  const approveReturn = useMutation({
    mutationFn: (id: string) =>
      api.post(`/returns/${id}/approve`, officerFor === id ? { officerCredential: { employeeCode: officerCode, pin: officerPin } } : {}),
    onSuccess: () => {
      toast.success('Return approved — refund recorded');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      setOfficerFor(null);
      setOfficerCode('');
      setOfficerPin('');
    },
    onError: (err, id) => {
      if (err && typeof err === 'object' && 'response' in err) {
        const response = (err as { response?: { data?: { error?: { code?: string } } } }).response;
        if (response?.data?.error?.code === 'OFFICER_APPROVAL_REQUIRED') {
          setOfficerFor(id);
          toast.error('Approving a return requires officer approval — enter officer credentials and try again');
          return;
        }
      }
      toast.error(extractErrorMessage(err, 'Could not approve return'));
    },
  });

  const rejectReturn = useMutation({
    mutationFn: ({ id, reason: rejectReason }: { id: string; reason: string }) => api.post(`/returns/${id}/reject`, { reason: rejectReason }),
    onSuccess: () => {
      toast.success('Return rejected');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not reject return')),
  });

  const createExchange = useMutation({
    mutationFn: ({ id, replacementOrderId }: { id: string; replacementOrderId: string }) =>
      api.post(`/returns/${id}/exchange`, { replacementOrderId }),
    onSuccess: () => {
      toast.success('Exchange linked to replacement order');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create exchange')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Returns & Exchanges</h2>
          <p className="text-muted-foreground">
            Return items from a completed order, get officer approval for the refund, and optionally link an exchange to a replacement order.
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'New return'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New return</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Completed order</Label>
              <select
                className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm"
                value={selectedOrderId}
                onChange={(e) => {
                  setSelectedOrderId(e.target.value);
                  setLineQuantities({});
                  setLineDecisions({});
                }}
              >
                <option value="">Select a completed order...</option>
                {completedOrders?.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — ${Number(o.grandTotal).toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this being returned?" />
            </div>

            {selectedOrder && (
              <div className="space-y-2 rounded-md border border-border p-3">
                {selectedOrder.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <span className="flex-1 text-sm">
                      {item.product.name}
                      {item.variant && ` (${item.variant.name})`} — qty {item.quantity} @ ${Number(item.unitPrice).toFixed(2)}
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={item.quantity}
                      placeholder="Return qty"
                      className="w-28"
                      value={lineQuantities[item.id] ?? ''}
                      onChange={(e) => setLineQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    />
                    <select
                      className="h-10 w-32 rounded-md border border-input bg-background px-2 text-sm"
                      value={lineDecisions[item.id] ?? 'RESTOCK'}
                      onChange={(e) => setLineDecisions((prev) => ({ ...prev, [item.id]: e.target.value as Decision }))}
                    >
                      <option value="RESTOCK">Restock</option>
                      <option value="WASTE">Waste</option>
                    </select>
                  </div>
                ))}
              </div>
            )}

            <Button
              className="w-full"
              disabled={!selectedOrderId || !reason || createReturn.isPending}
              onClick={() => createReturn.mutate()}
            >
              Submit return
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All returns</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-3">
              {returns?.map((ret) => (
                <div key={ret.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        Order {ret.order.orderNumber} · Invoice {ret.invoice.invoiceNumber}{' '}
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[ret.status]}`}>{ret.status}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ret.reason} · {new Date(ret.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {ret.refund && <p className="font-semibold">Refunded ${Number(ret.refund.amount).toFixed(2)}</p>}
                  </div>
                  <ul className="mt-2 text-sm text-muted-foreground">
                    {ret.items.map((item) => (
                      <li key={item.id}>
                        {item.quantity}x {item.orderItem.product.name} — {item.decision} — ${Number(item.amount).toFixed(2)}
                      </li>
                    ))}
                  </ul>

                  {ret.status === 'PENDING' && (
                    <div className="mt-3 space-y-2">
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => approveReturn.mutate(ret.id)} disabled={approveReturn.isPending}>
                          Approve
                        </Button>
                        <Input
                          placeholder="Rejection reason"
                          className="w-56"
                          value={rejectReasons[ret.id] ?? ''}
                          onChange={(e) => setRejectReasons((prev) => ({ ...prev, [ret.id]: e.target.value }))}
                        />
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={!rejectReasons[ret.id] || rejectReturn.isPending}
                          onClick={() => rejectReturn.mutate({ id: ret.id, reason: rejectReasons[ret.id] })}
                        >
                          Reject
                        </Button>
                      </div>
                      {officerFor === ret.id && (
                        <div className="flex flex-wrap items-end gap-3 rounded-md border border-destructive/50 bg-destructive/5 p-3">
                          <div className="space-y-1.5">
                            <Label>Officer employee code</Label>
                            <Input value={officerCode} onChange={(e) => setOfficerCode(e.target.value)} className="w-40" />
                          </div>
                          <div className="space-y-1.5">
                            <Label>Officer PIN</Label>
                            <Input type="password" value={officerPin} onChange={(e) => setOfficerPin(e.target.value)} className="w-32" />
                          </div>
                          <Button size="sm" onClick={() => approveReturn.mutate(ret.id)} disabled={approveReturn.isPending}>
                            Retry approve
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {ret.status === 'APPROVED' && !ret.exchange && (
                    <div className="mt-3 flex items-center gap-2">
                      <select
                        className="h-10 w-64 rounded-md border border-input bg-background px-3 text-sm"
                        value={exchangeOrderIds[ret.id] ?? ''}
                        onChange={(e) => setExchangeOrderIds((prev) => ({ ...prev, [ret.id]: e.target.value }))}
                      >
                        <option value="">Select replacement order...</option>
                        {allOrders?.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.orderNumber} — ${Number(o.grandTotal).toFixed(2)}
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!exchangeOrderIds[ret.id] || createExchange.isPending}
                        onClick={() => createExchange.mutate({ id: ret.id, replacementOrderId: exchangeOrderIds[ret.id] })}
                      >
                        Link exchange
                      </Button>
                    </div>
                  )}
                  {ret.exchange && <p className="mt-2 text-xs text-muted-foreground">Exchanged for a replacement order.</p>}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
