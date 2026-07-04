import { useQuery } from '@tanstack/react-query';
import { customerApi } from '@/lib/customerApiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface OfferRow {
  id: string;
  code: string | null;
  name: string;
  kind: string;
  value: string;
  minOrderAmount: string | null;
}

export default function OffersPage() {
  const { data: offers, isLoading } = useQuery({
    queryKey: ['customer-offers'],
    queryFn: async () => (await customerApi.get<OfferRow[]>('/customer/offers')).data,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Offers for you</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : offers?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No offers available right now.</p>
        ) : (
          offers?.map((offer) => (
            <div key={offer.id} className="rounded-md border border-border p-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">{offer.name}</p>
                {offer.code && <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs">{offer.code}</span>}
              </div>
              <p className="text-sm text-muted-foreground">
                {offer.kind === 'PERCENTAGE' && `${offer.value}% off`}
                {offer.kind === 'FLAT' && `$${offer.value} off`}
                {offer.kind === 'BOGO' && 'Buy X get Y free'}
                {offer.minOrderAmount && ` · min order $${offer.minOrderAmount}`}
              </p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
