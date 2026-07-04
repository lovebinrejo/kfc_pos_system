import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Printer, RefreshCw, Trash2, Wheat } from 'lucide-react';
import { createProductSchema, type CreateProductInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Barcode } from '@/components/Barcode';
import { RecipeDialog } from '@/staff/components/RecipeDialog';

interface CategoryOption {
  id: string;
  name: string;
}

interface TaxGroupOption {
  id: string;
  name: string;
}

interface ModifierGroupOption {
  id: string;
  name: string;
}

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  basePrice: string;
  isActive: boolean;
  isAvailable: boolean;
  trackInventory: boolean;
  category: { name: string };
  taxGroup: { name: string } | null;
  variants: { id: string; name: string; priceDelta: string }[];
}

export default function ProductsPage() {
  const [showForm, setShowForm] = useState(false);
  const [labelProduct, setLabelProduct] = useState<ProductRow | null>(null);
  const [recipeProduct, setRecipeProduct] = useState<ProductRow | null>(null);
  const queryClient = useQueryClient();

  const { data: products, isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: async () => (await api.get<ProductRow[]>('/products')).data,
  });
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<CategoryOption[]>('/categories')).data,
  });
  const { data: taxGroups } = useQuery({
    queryKey: ['tax-groups'],
    queryFn: async () => (await api.get<TaxGroupOption[]>('/tax-groups')).data,
  });
  const { data: modifierGroups } = useQuery({
    queryKey: ['modifier-groups'],
    queryFn: async () => (await api.get<ModifierGroupOption[]>('/modifier-groups')).data,
  });

  const defaultValues: CreateProductInput = {
    categoryId: '',
    sku: '',
    name: '',
    basePrice: 0,
    isCombo: false,
    trackInventory: false,
    variants: [],
    modifierGroupIds: [],
    comboComponents: [],
  };

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateProductInput>({ resolver: zodResolver(createProductSchema), defaultValues });

  const { fields, append, remove } = useFieldArray({ control, name: 'variants' });

  const createProduct = useMutation({
    mutationFn: (values: CreateProductInput) => api.post('/products', values),
    onSuccess: () => {
      toast.success('Product created');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      reset(defaultValues);
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create product')),
  });

  const regenerateBarcode = useMutation({
    mutationFn: (id: string) => api.post(`/products/${id}/regenerate-barcode`),
    onSuccess: () => {
      toast.success('Barcode regenerated');
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not regenerate barcode')),
  });

  const toggleAvailable = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      api.patch(`/products/${id}`, { isAvailable }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update product')),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Products</h2>
          <p className="text-muted-foreground">Menu items, priced and ready for the POS.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add product'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New product</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit((values) => createProduct.mutate(values))} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" {...register('name')} />
                  {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sku">SKU</Label>
                  <Input id="sku" {...register('sku')} />
                  {errors.sku && <p className="text-xs text-destructive">{errors.sku.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="categoryId">Category</Label>
                  <select
                    id="categoryId"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...register('categoryId')}
                  >
                    <option value="">Select a category...</option>
                    {categories?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {errors.categoryId && <p className="text-xs text-destructive">{errors.categoryId.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="basePrice">Base price</Label>
                  <Input id="basePrice" type="number" step="0.01" {...register('basePrice', { valueAsNumber: true })} />
                  {errors.basePrice && <p className="text-xs text-destructive">{errors.basePrice.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="taxGroupId">Tax group</Label>
                  <select
                    id="taxGroupId"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...register('taxGroupId')}
                  >
                    <option value="">No tax</option>
                    {taxGroups?.map((tg) => (
                      <option key={tg.id} value={tg.id}>
                        {tg.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="barcode">Barcode (optional)</Label>
                  <Input id="barcode" placeholder="Auto-generated if left blank" {...register('barcode')} />
                </div>
              </div>

              <div className="flex gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" {...register('trackInventory')} />
                  Tracks inventory (deducts ingredients on sale)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" {...register('isCombo')} />
                  Is a combo
                </label>
              </div>

              <div className="space-y-2">
                <Label>Variants (optional)</Label>
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <Input placeholder="Regular / Large" {...register(`variants.${index}.name`)} />
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Price delta"
                      className="w-32"
                      {...register(`variants.${index}.priceDelta`, { valueAsNumber: true })}
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', priceDelta: 0 })}>
                  <Plus className="h-4 w-4" /> Add variant
                </Button>
              </div>

              {modifierGroups && modifierGroups.length > 0 && (
                <div className="space-y-2">
                  <Label>Modifier groups</Label>
                  <div className="flex flex-wrap gap-3">
                    {modifierGroups.map((mg) => (
                      <label key={mg.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" value={mg.id} {...register('modifierGroupIds')} />
                        {mg.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create product'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All products</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">SKU</th>
                    <th className="py-2 pr-4 font-medium">Category</th>
                    <th className="py-2 pr-4 font-medium">Price</th>
                    <th className="py-2 pr-4 font-medium">Barcode</th>
                    <th className="py-2 pr-4 font-medium">Available</th>
                    <th className="py-2 pr-4 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {products?.map((p) => (
                    <tr key={p.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{p.name}</td>
                      <td className="py-2 pr-4">{p.sku}</td>
                      <td className="py-2 pr-4">{p.category.name}</td>
                      <td className="py-2 pr-4">${Number(p.basePrice).toFixed(2)}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{p.barcode ?? '—'}</td>
                      <td className="py-2 pr-4">
                        <Button variant="outline" size="sm" onClick={() => toggleAvailable.mutate({ id: p.id, isAvailable: !p.isAvailable })}>
                          {p.isAvailable ? '86 item' : 'Mark available'}
                        </Button>
                      </td>
                      <td className="py-2 pr-4">
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" title="Print label" onClick={() => setLabelProduct(p)}>
                            <Printer className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Regenerate barcode"
                            onClick={() => regenerateBarcode.mutate(p.id)}
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Manage recipe" onClick={() => setRecipeProduct(p)}>
                            <Wheat className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!labelProduct} onOpenChange={(open) => !open && setLabelProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Product label</DialogTitle>
          </DialogHeader>
          {labelProduct && (
            <div id="print-label" className="flex flex-col items-center gap-2 py-4">
              <p className="text-lg font-semibold">{labelProduct.name}</p>
              <p className="text-sm text-muted-foreground">${Number(labelProduct.basePrice).toFixed(2)}</p>
              {labelProduct.barcode && <Barcode value={labelProduct.barcode} />}
              <Button onClick={() => window.print()}>Print</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!recipeProduct} onOpenChange={(open) => !open && setRecipeProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recipe — {recipeProduct?.name}</DialogTitle>
          </DialogHeader>
          {recipeProduct && <RecipeDialog productId={recipeProduct.id} onSaved={() => setRecipeProduct(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
