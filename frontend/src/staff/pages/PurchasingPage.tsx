import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { createSupplierSchema, createPurchaseOrderSchema, type CreateSupplierInput, type CreatePurchaseOrderInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface SupplierRow {
  id: string;
  name: string;
  contact: string | null;
}

interface IngredientOption {
  id: string;
  name: string;
  unit: string;
}

interface PurchaseOrderRow {
  id: string;
  status: string;
  createdAt: string;
  supplier: { name: string };
  createdBy: { name: string };
  items: { id: string; quantity: string; unitCost: string; ingredient: { name: string; unit: string } }[];
}

export default function PurchasingPage() {
  const queryClient = useQueryClient();
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [showPoForm, setShowPoForm] = useState(false);

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => (await api.get<SupplierRow[]>('/suppliers')).data,
  });
  const { data: ingredients } = useQuery({
    queryKey: ['ingredients'],
    queryFn: async () => (await api.get<IngredientOption[]>('/ingredients')).data,
  });
  const { data: purchaseOrders, isLoading } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: async () => (await api.get<PurchaseOrderRow[]>('/purchase-orders')).data,
  });

  const supplierForm = useForm<CreateSupplierInput>({ resolver: zodResolver(createSupplierSchema) });
  const createSupplier = useMutation({
    mutationFn: (values: CreateSupplierInput) => api.post('/suppliers', values),
    onSuccess: () => {
      toast.success('Supplier created');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      supplierForm.reset();
      setShowSupplierForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create supplier')),
  });

  const poForm = useForm<CreatePurchaseOrderInput>({
    resolver: zodResolver(createPurchaseOrderSchema),
    defaultValues: { supplierId: '', items: [{ ingredientId: '', quantity: 1, unitCost: 0 }] },
  });
  const { fields, append, remove } = useFieldArray({ control: poForm.control, name: 'items' });

  const createPo = useMutation({
    mutationFn: (values: CreatePurchaseOrderInput) => api.post('/purchase-orders', values),
    onSuccess: () => {
      toast.success('Purchase order created');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      poForm.reset({ supplierId: '', items: [{ ingredientId: '', quantity: 1, unitCost: 0 }] });
      setShowPoForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create purchase order')),
  });

  const receivePo = useMutation({
    mutationFn: (id: string) => api.post(`/purchase-orders/${id}/receive`),
    onSuccess: () => {
      toast.success('Purchase order received — stock updated');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not receive purchase order')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Purchasing</h2>
        <p className="text-muted-foreground">Suppliers and purchase orders — receiving stocks the ingredient automatically.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Suppliers</CardTitle>
          <Button size="sm" onClick={() => setShowSupplierForm((v) => !v)}>
            {showSupplierForm ? 'Cancel' : 'Add supplier'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showSupplierForm && (
            <form
              onSubmit={supplierForm.handleSubmit((values) => createSupplier.mutate(values))}
              className="flex items-end gap-3"
            >
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input {...supplierForm.register('name')} />
              </div>
              <div className="space-y-1.5">
                <Label>Contact</Label>
                <Input {...supplierForm.register('contact')} />
              </div>
              <Button type="submit">Create</Button>
            </form>
          )}
          <div className="flex flex-wrap gap-2">
            {suppliers?.map((s) => (
              <span key={s.id} className="rounded-full bg-muted px-3 py-1 text-xs">
                {s.name} {s.contact && `· ${s.contact}`}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Purchase orders</CardTitle>
          <Button size="sm" onClick={() => setShowPoForm((v) => !v)}>
            {showPoForm ? 'Cancel' : 'New purchase order'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showPoForm && (
            <form onSubmit={poForm.handleSubmit((values) => createPo.mutate(values))} className="space-y-3 rounded-md border border-border p-3">
              <div className="space-y-1.5">
                <Label>Supplier</Label>
                <select className="h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm" {...poForm.register('supplierId')}>
                  <option value="">Select a supplier...</option>
                  {suppliers?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              {fields.map((field, index) => (
                <div key={field.id} className="flex items-center gap-2">
                  <select
                    className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                    {...poForm.register(`items.${index}.ingredientId`)}
                  >
                    <option value="">Select ingredient...</option>
                    {ingredients?.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unit})
                      </option>
                    ))}
                  </select>
                  <Input type="number" step="0.001" placeholder="Qty" className="w-24" {...poForm.register(`items.${index}.quantity`, { valueAsNumber: true })} />
                  <Input type="number" step="0.01" placeholder="Unit cost" className="w-28" {...poForm.register(`items.${index}.unitCost`, { valueAsNumber: true })} />
                  <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => append({ ingredientId: '', quantity: 1, unitCost: 0 })}>
                <Plus className="h-4 w-4" /> Add line
              </Button>
              <Button type="submit" className="w-full">
                Create purchase order
              </Button>
            </form>
          )}

          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-3">
              {purchaseOrders?.map((po) => (
                <div key={po.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {po.supplier.name} · <span className="uppercase">{po.status}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(po.createdAt).toLocaleString()} · by {po.createdBy.name}
                      </p>
                    </div>
                    {po.status !== 'RECEIVED' && (
                      <Button size="sm" onClick={() => receivePo.mutate(po.id)} disabled={receivePo.isPending}>
                        Receive
                      </Button>
                    )}
                  </div>
                  <ul className="mt-2 text-sm text-muted-foreground">
                    {po.items.map((item) => (
                      <li key={item.id}>
                        {item.ingredient.name}: {item.quantity} {item.ingredient.unit} @ ${Number(item.unitCost).toFixed(2)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
