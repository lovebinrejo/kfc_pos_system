import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { createQuotationSchema, type CreateQuotationInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useTerminalSessionStore } from '@/stores/terminalSessionStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ProductOption {
  id: string;
  name: string;
  basePrice: string;
  variants: { id: string; name: string; priceDelta: string }[];
}

interface QuotationItemRow {
  id: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  product: { name: string };
  variant: { name: string } | null;
}

interface QuotationRow {
  id: string;
  quotationNumber: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'EXPIRED' | 'CONVERTED';
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  validUntil: string | null;
  notes: string | null;
  convertedOrderId: string | null;
  customer: { name: string; phone: string } | null;
  items: QuotationItemRow[];
}

interface TerminalOption {
  id: string;
  name: string;
  code: string;
}

interface TableOption {
  id: string;
  code: string;
  status: string;
}

const STATUS_STYLES: Record<QuotationRow['status'], string> = {
  DRAFT: 'bg-muted text-muted-foreground',
  SENT: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  ACCEPTED: 'bg-primary/10 text-primary',
  EXPIRED: 'bg-destructive/10 text-destructive',
  CONVERTED: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
};

export default function QuotationsPage() {
  const queryClient = useQueryClient();
  const { terminalId } = useTerminalSessionStore();
  const [showForm, setShowForm] = useState(false);
  const [convertTarget, setConvertTarget] = useState<QuotationRow | null>(null);
  const [convertType, setConvertType] = useState<'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>('TAKEAWAY');
  const [convertTableId, setConvertTableId] = useState('');
  const [convertTerminalId, setConvertTerminalId] = useState(terminalId ?? '');

  const { data: quotations, isLoading } = useQuery({
    queryKey: ['quotations'],
    queryFn: async () => (await api.get<QuotationRow[]>('/quotations')).data,
  });
  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: async () => (await api.get<ProductOption[]>('/products')).data,
  });
  const { data: terminals } = useQuery({
    queryKey: ['terminals'],
    queryFn: async () => (await api.get<TerminalOption[]>('/terminals')).data,
  });
  const { data: openShift } = useQuery({
    queryKey: ['open-shift', convertTerminalId],
    queryFn: async () => (await api.get<{ id: string } | null>(`/shifts/terminal/${convertTerminalId}/open`)).data,
    enabled: !!convertTerminalId,
  });
  const { data: tables } = useQuery({
    queryKey: ['tables'],
    queryFn: async () => (await api.get<TableOption[]>('/tables')).data,
    enabled: !!convertTarget && convertType === 'DINE_IN',
  });

  const form = useForm<CreateQuotationInput>({
    resolver: zodResolver(createQuotationSchema),
    defaultValues: {
      customerPhone: undefined,
      validUntil: undefined,
      notes: undefined,
      items: [{ productId: '', variantId: undefined, quantity: 1, specialInstructions: undefined, modifierOptionIds: [] }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'items' });

  const createQuotation = useMutation({
    mutationFn: (values: CreateQuotationInput) => api.post('/quotations', values),
    onSuccess: () => {
      toast.success('Quotation created');
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      form.reset({
        customerPhone: undefined,
        validUntil: undefined,
        notes: undefined,
        items: [{ productId: '', variantId: undefined, quantity: 1, specialInstructions: undefined, modifierOptionIds: [] }],
      });
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create quotation')),
  });

  const sendQuotation = useMutation({
    mutationFn: (id: string) => api.post(`/quotations/${id}/send`),
    onSuccess: () => {
      toast.success('Quotation sent');
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not send quotation')),
  });

  const acceptQuotation = useMutation({
    mutationFn: (id: string) => api.post(`/quotations/${id}/accept`),
    onSuccess: () => {
      toast.success('Quotation accepted');
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not accept quotation')),
  });

  const convertQuotation = useMutation({
    mutationFn: () =>
      api.post(`/quotations/${convertTarget!.id}/convert`, {
        terminalId: convertTerminalId,
        shiftId: openShift?.id,
        type: convertType,
        tableId: convertType === 'DINE_IN' ? convertTableId : undefined,
      }),
    onSuccess: () => {
      toast.success('Quotation converted to an order');
      queryClient.invalidateQueries({ queryKey: ['quotations'] });
      setConvertTarget(null);
      setConvertTableId('');
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not convert quotation')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Quotations</h2>
          <p className="text-muted-foreground">Draft a price quote, send it to a customer, and convert it to a real order once accepted.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'New quotation'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New quotation</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit((values) => createQuotation.mutate(values))} className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <div className="space-y-1.5">
                  <Label>Customer phone (optional)</Label>
                  <Input {...form.register('customerPhone')} className="w-48" />
                </div>
                <div className="space-y-1.5">
                  <Label>Valid until (optional)</Label>
                  <Input type="date" {...form.register('validUntil')} className="w-48" />
                </div>
                <div className="space-y-1.5 flex-1">
                  <Label>Notes (optional)</Label>
                  <Input {...form.register('notes')} />
                </div>
              </div>

              {fields.map((field, index) => {
                const selectedProductId = form.watch(`items.${index}.productId`);
                const selectedProduct = products?.find((p) => p.id === selectedProductId);
                return (
                  <div key={field.id} className="flex items-center gap-2">
                    <select
                      className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                      {...form.register(`items.${index}.productId`)}
                    >
                      <option value="">Select product...</option>
                      {products?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (${Number(p.basePrice).toFixed(2)})
                        </option>
                      ))}
                    </select>
                    <select
                      className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
                      disabled={!selectedProduct?.variants.length}
                      {...form.register(`items.${index}.variantId`)}
                    >
                      <option value="">No variant</option>
                      {selectedProduct?.variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      min={1}
                      placeholder="Qty"
                      className="w-20"
                      {...form.register(`items.${index}.quantity`, { valueAsNumber: true })}
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({ productId: '', variantId: undefined, quantity: 1, specialInstructions: undefined, modifierOptionIds: [] })
                }
              >
                <Plus className="h-4 w-4" /> Add line
              </Button>
              <Button type="submit" className="w-full" disabled={createQuotation.isPending}>
                Create quotation
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All quotations</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-3">
              {quotations?.map((q) => (
                <div key={q.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {q.quotationNumber}{' '}
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[q.status]}`}>{q.status}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {q.customer ? `${q.customer.name} · ${q.customer.phone}` : 'Walk-in / no customer'}
                        {q.validUntil && ` · valid until ${new Date(q.validUntil).toLocaleDateString()}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">${Number(q.grandTotal).toFixed(2)}</p>
                      {q.status === 'DRAFT' && (
                        <Button size="sm" variant="outline" onClick={() => sendQuotation.mutate(q.id)}>
                          Send
                        </Button>
                      )}
                      {q.status === 'SENT' && (
                        <Button size="sm" variant="outline" onClick={() => acceptQuotation.mutate(q.id)}>
                          Accept
                        </Button>
                      )}
                      {(q.status === 'DRAFT' || q.status === 'SENT' || q.status === 'ACCEPTED') && (
                        <Button size="sm" onClick={() => setConvertTarget(q)}>
                          Convert to order
                        </Button>
                      )}
                    </div>
                  </div>
                  <ul className="mt-2 text-sm text-muted-foreground">
                    {q.items.map((item) => (
                      <li key={item.id}>
                        {item.quantity}x {item.product.name}
                        {item.variant && ` (${item.variant.name})`} — ${Number(item.lineTotal).toFixed(2)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!convertTarget} onOpenChange={(open) => !open && setConvertTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convert {convertTarget?.quotationNumber} to an order</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Terminal</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={convertTerminalId}
                onChange={(e) => setConvertTerminalId(e.target.value)}
              >
                <option value="">Select a terminal...</option>
                {terminals?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
              {convertTerminalId && !openShift && (
                <p className="text-xs text-destructive">This terminal has no open shift — open one at Cash Desk first.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Order type</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={convertType}
                onChange={(e) => setConvertType(e.target.value as typeof convertType)}
              >
                <option value="TAKEAWAY">Takeaway</option>
                <option value="DINE_IN">Dine-in</option>
                <option value="DELIVERY">Delivery</option>
              </select>
            </div>
            {convertType === 'DINE_IN' && (
              <div className="space-y-1.5">
                <Label>Table</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={convertTableId}
                  onChange={(e) => setConvertTableId(e.target.value)}
                >
                  <option value="">Select a table...</option>
                  {tables
                    ?.filter((t) => t.status === 'AVAILABLE')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code}
                      </option>
                    ))}
                </select>
              </div>
            )}
            <Button
              className="w-full"
              disabled={!convertTerminalId || !openShift || (convertType === 'DINE_IN' && !convertTableId) || convertQuotation.isPending}
              onClick={() => convertQuotation.mutate()}
            >
              Convert
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
