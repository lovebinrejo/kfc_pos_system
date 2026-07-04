import { useQuery } from '@tanstack/react-query';
import { customerApi } from '@/lib/customerApiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface MenuProduct {
  id: string;
  name: string;
  description: string | null;
  basePrice: string;
  variants: { id: string; name: string; priceDelta: string }[];
}

interface MenuCategory {
  id: string;
  name: string;
  products: MenuProduct[];
}

export default function MenuPage() {
  const { data: categories, isLoading } = useQuery({
    queryKey: ['customer-menu'],
    queryFn: async () => (await customerApi.get<MenuCategory[]>('/customer/menu')).data,
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading menu...</p>;

  return (
    <div className="space-y-6">
      {categories?.map((category) => (
        <Card key={category.id}>
          <CardHeader>
            <CardTitle>{category.name}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {category.products.map((product) => (
              <div key={product.id} className="rounded-md border border-border p-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{product.name}</p>
                  <p className="font-semibold">${Number(product.basePrice).toFixed(2)}</p>
                </div>
                {product.description && <p className="text-sm text-muted-foreground">{product.description}</p>}
                {product.variants.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {product.variants.map((v) => `${v.name} (+${Number(v.priceDelta).toFixed(2)})`).join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
      {categories?.length === 0 && <p className="text-sm text-muted-foreground">No items available right now.</p>}
    </div>
  );
}
