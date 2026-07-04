import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { QrCode } from '@/components/QrCode';
import type { InvoiceDetail, OrderDetail } from './types';

type Method = 'CASH' | 'CARD' | 'WALLET' | 'QR' | 'LOYALTY_POINTS' | 'GIFT_CARD';

export function BillingDialog({
  open,
  order: initialOrder,
  onOpenChange,
  onSettled,
}: {
  open: boolean;
  order: OrderDetail;
  onOpenChange: (open: boolean) => void;
  onSettled: () => void;
}) {
  const queryClient = useQueryClient();
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>('CASH');
  const [amount, setAmount] = useState('');
  const [giftCardCode, setGiftCardCode] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [officerCode, setOfficerCode] = useState('');
  const [officerPin, setOfficerPin] = useState('');
  const [needsOfficerApproval, setNeedsOfficerApproval] = useState(false);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [qrPaymentId, setQrPaymentId] = useState<string | null>(null);
  const [needsOtp, setNeedsOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpDevCode, setOtpDevCode] = useState<string | null>(null);

  const { data: order, refetch: refetchOrder } = useQuery({
    queryKey: ['order', initialOrder.id],
    queryFn: async () => (await api.get<OrderDetail>(`/orders/${initialOrder.id}`)).data,
    initialData: initialOrder,
    enabled: open,
  });

  useEffect(() => {
    if (!open) {
      setInvoiceId(null);
      setQrPayload(null);
      setQrPaymentId(null);
      setDiscountCode('');
      setNeedsOfficerApproval(false);
      setNeedsOtp(false);
      setOtpSent(false);
      setOtpCode('');
      setOtpDevCode(null);
    }
  }, [open]);

  const requestOtp = useMutation({
    mutationFn: () => api.post(`/orders/${initialOrder.id}/otp/request`),
    onSuccess: (res) => {
      setOtpSent(true);
      setOtpDevCode(res.data.devOtp ?? null);
      toast.success('OTP sent to customer');
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not send OTP')),
  });

  const verifyOtp = useMutation({
    mutationFn: () => api.post(`/orders/${initialOrder.id}/otp/verify`, { code: otpCode }),
    onSuccess: () => {
      toast.success('OTP verified');
      setNeedsOtp(false);
      pay.mutate();
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Incorrect OTP')),
  });

  const applyDiscount = useMutation({
    mutationFn: () =>
      api.post(`/orders/${initialOrder.id}/discounts`, {
        code: discountCode,
        officerCredential: needsOfficerApproval ? { employeeCode: officerCode, pin: officerPin } : undefined,
      }),
    onSuccess: async () => {
      toast.success('Discount applied');
      setDiscountCode('');
      setNeedsOfficerApproval(false);
      await refetchOrder();
    },
    onError: (err) => {
      if (err && typeof err === 'object' && 'response' in err) {
        const response = (err as { response?: { data?: { error?: { code?: string } } } }).response;
        if (response?.data?.error?.code === 'OFFICER_APPROVAL_REQUIRED') {
          setNeedsOfficerApproval(true);
          toast.error('This discount needs officer approval — enter officer PIN and try again');
          return;
        }
      }
      toast.error(extractErrorMessage(err, 'Could not apply discount'));
    },
  });

  const removeDiscount = useMutation({
    mutationFn: (discountId: string) => api.delete(`/orders/${initialOrder.id}/discounts/${discountId}`),
    onSuccess: async () => {
      toast.success('Discount removed');
      await refetchOrder();
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not remove discount')),
  });

  const generateInvoice = useMutation({
    mutationFn: () => api.post<InvoiceDetail>(`/orders/${initialOrder.id}/invoice`),
    onSuccess: (res) => setInvoiceId(res.data.id),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not generate invoice')),
  });

  const { data: invoice, refetch: refetchInvoice } = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: async () => (await api.get<InvoiceDetail>(`/invoices/${invoiceId}`)).data,
    enabled: !!invoiceId,
  });

  const paid = invoice?.payments.filter((p) => p.status === 'SUCCESS').reduce((s, p) => s + Number(p.amount), 0) ?? 0;
  const remaining = invoice ? Number(invoice.grandTotal) - paid : 0;

  useEffect(() => {
    if (invoice && remaining > 0 && !amount) setAmount(remaining.toFixed(2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice]);

  const pay = useMutation({
    mutationFn: async () => {
      if (!invoiceId) return;
      if (method === 'QR') {
        const res = await api.post(`/invoices/${invoiceId}/payments/qr`, { amount: Number(amount), idempotencyKey: crypto.randomUUID() });
        setQrPayload(res.data.qrPayload);
        setQrPaymentId(res.data.payment.id);
      } else {
        await api.post(`/invoices/${invoiceId}/payments`, {
          method,
          amount: Number(amount),
          giftCardCode: method === 'GIFT_CARD' ? giftCardCode : undefined,
          idempotencyKey: crypto.randomUUID(),
        });
        setAmount('');
        await refetchInvoice();
        onSettled();
      }
    },
    onError: (err) => {
      if (err && typeof err === 'object' && 'response' in err) {
        const response = (err as { response?: { data?: { error?: { code?: string } } } }).response;
        if (response?.data?.error?.code === 'OTP_VERIFICATION_REQUIRED') {
          setNeedsOtp(true);
          toast.error('This payment needs the customer to verify a one-time code first');
          return;
        }
      }
      toast.error(extractErrorMessage(err, 'Payment failed'));
    },
  });

  const confirmQr = useMutation({
    mutationFn: () => api.post(`/payments/${qrPaymentId}/confirm-qr`),
    onSuccess: async () => {
      toast.success('Payment confirmed');
      setQrPayload(null);
      setQrPaymentId(null);
      setAmount('');
      await refetchInvoice();
      onSettled();
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not confirm payment')),
  });

  const currentOrder = order ?? initialOrder;
  const methods: Method[] = ['CASH', 'CARD', 'WALLET', 'QR', 'GIFT_CARD', ...(currentOrder.customer ? (['LOYALTY_POINTS'] as Method[]) : [])];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Checkout — {currentOrder.orderNumber}</DialogTitle>
        </DialogHeader>

        {!invoiceId ? (
          <div className="space-y-4">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${Number(currentOrder.subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>${Number(currentOrder.taxTotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-${Number(currentOrder.discountTotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>${Number(currentOrder.grandTotal).toFixed(2)}</span>
              </div>
            </div>

            {currentOrder.discounts.length > 0 && (
              <div className="space-y-1">
                {currentOrder.discounts.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-md bg-muted px-2 py-1 text-xs">
                    <span>
                      {d.discount?.name ?? 'Discount'} (-${Number(d.amount).toFixed(2)})
                    </span>
                    <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => removeDiscount.mutate(d.id)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {currentOrder.customer && (
              <p className="text-xs text-muted-foreground">
                Customer: {currentOrder.customer.name} · {currentOrder.customer.loyaltyPoints} loyalty points
              </p>
            )}

            <div className="flex gap-2">
              <Input placeholder="Discount code" value={discountCode} onChange={(e) => setDiscountCode(e.target.value)} />
              <Button variant="outline" onClick={() => applyDiscount.mutate()} disabled={!discountCode || applyDiscount.isPending}>
                Apply
              </Button>
            </div>
            {needsOfficerApproval && (
              <div className="flex items-end gap-2 rounded-md border border-destructive/50 bg-destructive/5 p-3">
                <div className="space-y-1">
                  <label className="text-xs">Officer code</label>
                  <Input value={officerCode} onChange={(e) => setOfficerCode(e.target.value)} className="w-28" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs">Officer PIN</label>
                  <Input type="password" value={officerPin} onChange={(e) => setOfficerPin(e.target.value)} className="w-24" />
                </div>
              </div>
            )}

            <Button className="w-full" onClick={() => generateInvoice.mutate()} disabled={generateInvoice.isPending}>
              Proceed to payment
            </Button>
          </div>
        ) : !invoice ? (
          <p className="text-sm text-muted-foreground">Preparing invoice...</p>
        ) : remaining <= 0 ? (
          <div id="print-receipt" className="space-y-2 text-sm">
            <p className="text-lg font-semibold text-emerald-600">Paid in full</p>
            <p>Invoice: {invoice.invoiceNumber}</p>
            {currentOrder.items.map((i) => (
              <div key={i.id} className="flex justify-between">
                <span>
                  {i.quantity}x {i.product.name}
                </span>
                <span>${Number(i.lineTotal).toFixed(2)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>Total</span>
              <span>${Number(invoice.grandTotal).toFixed(2)}</span>
            </div>
            <Button className="w-full" onClick={() => window.print()}>
              Print receipt
            </Button>
            <Button className="w-full" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        ) : qrPayload ? (
          <div className="flex flex-col items-center gap-3">
            <QrCode value={qrPayload} />
            <p className="text-sm text-muted-foreground">Ask the customer to scan with their UPI app</p>
            <Button onClick={() => confirmQr.mutate()} disabled={confirmQr.isPending}>
              I've confirmed payment received
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-between text-sm">
              <span>Total due</span>
              <span className="font-semibold">${Number(invoice.grandTotal).toFixed(2)}</span>
            </div>
            {paid > 0 && (
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Already paid</span>
                <span>${paid.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-semibold">
              <span>Remaining</span>
              <span>${remaining.toFixed(2)}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {methods.map((m) => (
                <Button key={m} size="sm" variant={method === m ? 'default' : 'outline'} onClick={() => setMethod(m)}>
                  {m.replace('_', ' ')}
                </Button>
              ))}
            </div>

            {method === 'GIFT_CARD' && (
              <Input placeholder="Gift card code" value={giftCardCode} onChange={(e) => setGiftCardCode(e.target.value)} />
            )}
            {method === 'LOYALTY_POINTS' && currentOrder.customer && (
              <p className="text-xs text-muted-foreground">
                Available: {currentOrder.customer.loyaltyPoints} points (${(currentOrder.customer.loyaltyPoints / 100).toFixed(2)})
              </p>
            )}

            <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />

            {needsOtp && (
              <div className="space-y-2 rounded-md border border-destructive/50 bg-destructive/5 p-3">
                <p className="text-xs">This payment requires the customer to verify a one-time code.</p>
                {!otpSent ? (
                  <Button size="sm" variant="outline" onClick={() => requestOtp.mutate()} disabled={requestOtp.isPending}>
                    Send code to customer
                  </Button>
                ) : (
                  <div className="flex items-end gap-2">
                    <div className="space-y-1">
                      <label className="text-xs">Code</label>
                      <Input value={otpCode} onChange={(e) => setOtpCode(e.target.value)} maxLength={6} className="w-28" />
                      {otpDevCode && <p className="text-xs text-muted-foreground">Dev code: {otpDevCode}</p>}
                    </div>
                    <Button size="sm" onClick={() => verifyOtp.mutate()} disabled={otpCode.length !== 6 || verifyOtp.isPending}>
                      Verify & retry payment
                    </Button>
                  </div>
                )}
              </div>
            )}

            <Button
              className="w-full"
              disabled={!amount || pay.isPending || needsOtp || (method === 'GIFT_CARD' && !giftCardCode)}
              onClick={() => pay.mutate()}
            >
              {method === 'QR' ? 'Generate QR' : `Pay $${amount || '0.00'}`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
