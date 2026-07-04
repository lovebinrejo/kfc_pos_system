import { useQuery } from '@tanstack/react-query';
import { customerApi } from '@/lib/customerApiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface LoyaltySummary {
  points: number;
  tier: { name: string; minPoints: number; benefits: string | null } | null;
  nextTier: { name: string; minPoints: number } | null;
  ledger: { id: string; type: string; points: number; balanceAfter: number; createdAt: string }[];
}

export default function LoyaltyPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['customer-loyalty'],
    queryFn: async () => (await customerApi.get<LoyaltySummary>('/customer/loyalty')).data,
  });

  if (isLoading || !data) return <p className="text-sm text-muted-foreground">Loading...</p>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Your loyalty status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-3xl font-bold">{data.points} points</p>
          <p className="text-sm text-muted-foreground">
            Tier: <span className="font-medium text-foreground">{data.tier?.name ?? 'None yet'}</span>
          </p>
          {data.tier?.benefits && <p className="text-sm text-muted-foreground">{data.tier.benefits}</p>}
          {data.nextTier && (
            <p className="text-xs text-muted-foreground">
              {data.nextTier.minPoints - data.points} more points to reach {data.nextTier.name}
            </p>
          )}
          <p className="text-xs text-muted-foreground">100 points = $1.00 redeemable at checkout.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.ledger.length === 0 && <p className="text-sm text-muted-foreground">No activity yet.</p>}
          {data.ledger.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between border-b border-border py-1 text-sm last:border-0">
              <span>
                {entry.type} · {new Date(entry.createdAt).toLocaleDateString()}
              </span>
              <span className={entry.points >= 0 ? 'text-emerald-600' : 'text-destructive'}>
                {entry.points >= 0 ? '+' : ''}
                {entry.points}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
