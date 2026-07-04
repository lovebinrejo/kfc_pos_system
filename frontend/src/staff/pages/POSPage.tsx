import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Minus, Plus, ScanLine, Trash2 } from 'lucide-react';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { postResilient } from '@/lib/offlineQueue';
import { usePosSocket, useSocketEvent } from '@/lib/socket';
import { useTerminalSessionStore } from '@/stores/terminalSessionStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BillingDialog } from '@/staff/pos/BillingDialog';
import { VariantPickerDialog } from '@/staff/pos/VariantPickerDialog';
import type { ProductOption, DraftItem, OrderDetail } from '@/staff/pos/types';

interface CategoryOption {
  id: string;
  name: string;
}

export default function POSPage() {
  const [searchParams] = useSearchParams();
  const tableId = searchParams.get('tableId');
  const { terminalId, shiftId } = useTerminalSessionStore();
  const queryClient = useQueryClient();

  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>(tableId ? 'DINE_IN' : 'TAKEAWAY');
  const [orderId, setOrderId] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [pickerProduct, setPickerProduct] = useState<ProductOption | null>(null);
  const [billingOpen, setBillingOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');

  const { data: openShift } = useQuery({
    queryKey: ['open-shift', terminalId],
    queryFn: async () => (await api.get(`/shifts/terminal/${terminalId}/open`)).data,
    enabled: !!terminalId,
  });

  const { data: activeOrderForTable } = useQuery({
    queryKey: ['active-order-table', tableId],
    queryFn: async () => (await api.get<OrderDetail | null>(`/orders/active-for-table/${tableId}`)).data,
    enabled: !!tableId,
  });

  useEffect(() => {
    if (activeOrderForTable) setOrderId(activeOrderForTable.id);
  }, [activeOrderForTable]);

  const { data: order, refetch: refetchOrder } = useQuery({
    queryKey: ['order', orderId],
    queryFn: async () => (await api.get<OrderDetail>(`/orders/${orderId}`)).data,
    enabled: !!orderId,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<CategoryOption[]>('/categories')).data,
  });
  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: async () => (await api.get<ProductOption[]>('/products')).data,
  });

  const socket = usePosSocket();
  useSocketEvent<{ orderId: string }>(socket, 'order.updated', (payload) => {
    if (payload.orderId === orderId) refetchOrder();
  });

  const addToCart = (product: ProductOption, variantId?: string, modifierOptionIds: string[] = []) => {
    const variant = product.variants.find((v) => v.id === variantId);
    const modifierNames: string[] = [];
    let modifierDelta = 0;
    for (const pmg of product.modifierGroups) {
      for (const opt of pmg.modifierGroup.options) {
        if (modifierOptionIds.includes(opt.id)) {
          modifierNames.push(opt.name);
          modifierDelta += Number(opt.priceDelta);
        }
      }
    }
    const unitPrice = Number(product.basePrice) + Number(variant?.priceDelta ?? 0) + modifierDelta;

    setDraftItems((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        productId: product.id,
        productName: product.name,
        variantId,
        variantName: variant?.name,
        unitPrice,
        quantity: 1,
        modifierOptionIds,
        modifierNames,
      },
    ]);
  };

  const handleProductClick = (product: ProductOption) => {
    if (!product.isAvailable) {
      toast.error(`${product.name} is 86'd for today`);
      return;
    }
    if (product.variants.length > 0 || product.modifierGroups.length > 0) {
      setPickerProduct(product);
    } else {
      addToCart(product);
    }
  };

  const handleBarcodeSubmit = async () => {
    if (!barcodeInput.trim()) return;
    try {
      const res = await api.get<ProductOption>(`/products/by-barcode/${barcodeInput.trim()}`);
      handleProductClick(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'No product with that barcode'));
    } finally {
      setBarcodeInput('');
    }
  };

  const changeQuantity = (key: string, delta: number) => {
    setDraftItems((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)),
    );
  };

  const removeDraftItem = (key: string) => setDraftItems((prev) => prev.filter((i) => i.key !== key));

  const sendToKitchen = useMutation({
    mutationFn: async () => {
      const itemsPayload = draftItems.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
        modifierOptionIds: i.modifierOptionIds,
      }));

      let targetOrderId = orderId;
      if (!targetOrderId) {
        const result = await postResilient<OrderDetail>('/orders', {
          type: orderType,
          tableId: orderType === 'DINE_IN' ? tableId : undefined,
          terminalId,
          shiftId,
          idempotencyKey: crypto.randomUUID(),
          items: itemsPayload,
        });
        if (result.queued) {
          toast.info('Offline — order queued, will sync when back online');
          setDraftItems([]);
          return;
        }
        targetOrderId = result.data.id;
        setOrderId(targetOrderId);
      } else {
        await api.post(`/orders/${targetOrderId}/items`, { items: itemsPayload });
      }
      await api.post(`/orders/${targetOrderId}/fire-kot`);
      setDraftItems([]);
    },
    onSuccess: () => {
      toast.success('Sent to kitchen');
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['tables'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not send to kitchen')),
  });

  const voidItem = useMutation({
    mutationFn: ({ itemId, reason }: { itemId: string; reason: string }) =>
      api.post(`/orders/${orderId}/items/${itemId}/void`, { reason }),
    onSuccess: () => {
      toast.success('Item voided');
      refetchOrder();
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not void item — it may need officer approval')),
  });

  if (!terminalId) {
    return <p className="text-muted-foreground">Select a terminal on the Cash Desk page first.</p>;
  }
  if (!openShift) {
    return <p className="text-muted-foreground">No open shift on this terminal — open one from the Cash Desk page.</p>;
  }

  const filteredProducts = products?.filter((p) => !activeCategoryId || p.category.id === activeCategoryId) ?? [];
  const draftSubtotal = draftItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <div className="grid h-[calc(100vh-4rem)] grid-cols-3 gap-6">
      <div className="col-span-2 flex flex-col gap-4 overflow-hidden">
        <div className="flex items-center gap-2">
          <ScanLine className="h-5 w-5 text-muted-foreground" />
          <Input
            placeholder="Scan barcode and press Enter..."
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleBarcodeSubmit()}
            autoFocus
          />
          {!tableId && (
            <select
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              value={orderType}
              onChange={(e) => setOrderType(e.target.value as typeof orderType)}
            >
              <option value="TAKEAWAY">Takeaway</option>
              <option value="DELIVERY">Delivery</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={activeCategoryId === '' ? 'default' : 'outline'} onClick={() => setActiveCategoryId('')}>
            All
          </Button>
          {categories?.map((c) => (
            <Button key={c.id} size="sm" variant={activeCategoryId === c.id ? 'default' : 'outline'} onClick={() => setActiveCategoryId(c.id)}>
              {c.name}
            </Button>
          ))}
        </div>

        <div className="grid flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
          {filteredProducts.map((p) => (
            <button
              key={p.id}
              onClick={() => handleProductClick(p)}
              className="flex flex-col items-start gap-1 rounded-lg border border-border bg-card p-3 text-left hover:border-primary disabled:opacity-40"
              disabled={!p.isAvailable}
            >
              <span className="font-medium">{p.name}</span>
              <span className="text-sm text-muted-foreground">${Number(p.basePrice).toFixed(2)}</span>
              {!p.isAvailable && <span className="text-xs text-destructive">86'd</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col overflow-hidden border-l border-border pl-6">
        <h3 className="mb-2 text-lg font-semibold">
          {order ? `Order ${order.orderNumber}` : 'New order'} {tableId && order?.table && <span className="text-sm text-muted-foreground">· Table {order.table.code}</span>}
        </h3>

        <div className="flex-1 space-y-2 overflow-y-auto">
          {order?.items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-2 rounded-md border border-border p-2 text-sm">
              <div>
                <p className="font-medium">
                  {item.quantity}x {item.product.name} {item.variant && `(${item.variant.name})`}
                </p>
                {item.modifiers.length > 0 && (
                  <p className="text-xs text-muted-foreground">{item.modifiers.map((m) => m.modifierOption.name).join(', ')}</p>
                )}
                <p className="text-xs text-muted-foreground">{item.kotStatus === 'FIRED' ? 'Sent to kitchen' : 'Not yet sent'}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium">${Number(item.lineTotal).toFixed(2)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    const reason = window.prompt('Reason for voiding this item?');
                    if (reason) voidItem.mutate({ itemId: item.id, reason });
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}

          {draftItems.map((item) => (
            <div key={item.key} className="flex items-start justify-between gap-2 rounded-md border border-dashed border-border p-2 text-sm">
              <div>
                <p className="font-medium">
                  {item.productName} {item.variantName && `(${item.variantName})`}
                </p>
                {item.modifierNames.length > 0 && <p className="text-xs text-muted-foreground">{item.modifierNames.join(', ')}</p>}
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" onClick={() => changeQuantity(item.key, -1)}>
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="w-6 text-center">{item.quantity}</span>
                <Button variant="ghost" size="icon" onClick={() => changeQuantity(item.key, 1)}>
                  <Plus className="h-3 w-3" />
                </Button>
                <span className="w-16 text-right font-medium">${(item.unitPrice * item.quantity).toFixed(2)}</span>
                <Button variant="ghost" size="icon" onClick={() => removeDraftItem(item.key)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}

          {!order && draftItems.length === 0 && <p className="text-sm text-muted-foreground">Tap a product or scan a barcode to start.</p>}
        </div>

        <Card className="mt-3">
          <CardContent className="space-y-1 p-3 text-sm">
            {draftItems.length > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Draft (not sent)</span>
                <span>${draftSubtotal.toFixed(2)}</span>
              </div>
            )}
            {order && (
              <>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>${Number(order.subtotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span>${Number(order.taxTotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span>${Number(order.grandTotal).toFixed(2)}</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="mt-3 flex gap-2">
          <Button className="flex-1" disabled={draftItems.length === 0 || sendToKitchen.isPending} onClick={() => sendToKitchen.mutate()}>
            Send to kitchen
          </Button>
          <Button
            className="flex-1"
            variant="secondary"
            disabled={!order || order.items.length === 0}
            onClick={() => setBillingOpen(true)}
          >
            Checkout
          </Button>
        </div>
      </div>

      <Dialog open={!!pickerProduct} onOpenChange={(open) => !open && setPickerProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pickerProduct?.name}</DialogTitle>
          </DialogHeader>
          {pickerProduct && (
            <VariantPickerDialog
              product={pickerProduct}
              onConfirm={(variantId, modifierOptionIds) => {
                addToCart(pickerProduct, variantId, modifierOptionIds);
                setPickerProduct(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {order && (
        <BillingDialog
          open={billingOpen}
          order={order}
          onOpenChange={setBillingOpen}
          onSettled={() => {
            refetchOrder();
            queryClient.invalidateQueries({ queryKey: ['tables'] });
          }}
        />
      )}
    </div>
  );
}
