import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { api } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function downloadCsv(filename: string, columns: string[], rows: (string | number)[][][]) {
  const escape = (v: string | number) => {
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map(escape).join(','), ...rows.flat().map((row) => row.map(escape).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getReportCsvData(reportKey: ReportKey, data: any): { columns: string[]; rows: (string | number)[][][] } | null {
  switch (reportKey) {
    case 'sales':
      return {
        columns: ['Date', 'Orders', 'Subtotal', 'Discount', 'Tax', 'Grand total'],
        rows: [data.byDay.map((r: any) => [r.date, r.orders, r.subtotal, r.discountTotal, r.taxTotal, r.grandTotal])],
      };
    case 'tax':
      return {
        columns: ['Tax', 'Rate %', 'Taxable amount', 'Tax amount'],
        rows: [data.byTax.map((r: any) => [r.taxName, r.ratePercent, r.taxableAmount, r.taxAmount])],
      };
    case 'inventory':
      return {
        columns: ['Ingredient', 'Unit', 'Stock', 'Unit cost', 'Value', 'Reorder level', 'Low stock'],
        rows: [data.items.map((i: any) => [i.name, i.unit, i.currentStock, i.unitCost, i.value, i.reorderLevel, i.isLowStock ? 'Yes' : 'No'])],
      };
    case 'purchases':
      return {
        columns: ['Supplier', 'Orders', 'Total'],
        rows: [data.bySupplier.map((r: any) => [r.supplier, r.orders, r.total])],
      };
    case 'stock-audit-variance':
      return {
        columns: ['Completed at', 'Started by', 'Ingredient', 'System qty', 'Counted qty', 'Variance qty', 'Variance value'],
        rows: data.audits.flatMap((audit: any) =>
          audit.items.map((i: any) => [[
            new Date(audit.completedAt).toLocaleDateString(),
            audit.startedBy,
            i.ingredientName,
            i.systemQuantity,
            i.countedQuantity ?? '',
            i.varianceQuantity,
            i.varianceValue,
          ]])
        ),
      };
    case 'gift-card-liability':
      return {
        columns: ['Code', 'Current balance', 'Initial balance', 'Issued', 'Expires'],
        rows: [data.cards.map((c: any) => [c.code, c.currentBalance, c.initialBalance, new Date(c.issuedAt).toLocaleDateString(), c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : ''])],
      };
    case 'expenses':
      return {
        columns: ['Category', 'Total', 'Count'],
        rows: [data.byCategory.map((r: any) => [r.category, r.total, r.count])],
      };
    case 'loyalty':
      return {
        columns: ['Name', 'Phone', 'Points', 'Tier'],
        rows: [data.topCustomers.map((c: any) => [c.name, c.phone, c.loyaltyPoints, c.tier?.name ?? ''])],
      };
    default:
      return null;
  }
}

const REPORTS = [
  { key: 'sales', label: 'Sales', endpoint: '/reports/sales', dateRanged: true },
  { key: 'tax', label: 'Tax', endpoint: '/reports/tax', dateRanged: true },
  { key: 'inventory', label: 'Inventory', endpoint: '/reports/inventory', dateRanged: false },
  { key: 'purchases', label: 'Purchases', endpoint: '/reports/purchases', dateRanged: true },
  { key: 'stock-audit-variance', label: 'Stock Audit Variance', endpoint: '/reports/stock-audit-variance', dateRanged: true },
  { key: 'gift-card-liability', label: 'Gift Card Liability', endpoint: '/reports/gift-card-liability', dateRanged: false },
  { key: 'expenses', label: 'Expenses', endpoint: '/reports/expenses', dateRanged: true },
  { key: 'loyalty', label: 'Loyalty', endpoint: '/reports/loyalty', dateRanged: true },
] as const;

type ReportKey = (typeof REPORTS)[number]['key'];

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

function SimpleTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No data for this period.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            {columns.map((c) => (
              <th key={c} className="py-2 pr-4 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border last:border-0">
              {row.map((cell, j) => (
                <td key={j} className="py-2 pr-4">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatRow({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="rounded-md border border-border p-3">
          <p className="text-xs text-muted-foreground">{s.label}</p>
          <p className="text-lg font-semibold">{s.value}</p>
        </div>
      ))}
    </div>
  );
}

function ReportBody({ reportKey, data }: { reportKey: ReportKey; data: any }) {
  switch (reportKey) {
    case 'sales':
      return (
        <>
          <StatRow
            stats={[
              { label: 'Orders', value: String(data.totals.orders) },
              { label: 'Subtotal', value: money(data.totals.subtotal) },
              { label: 'Tax', value: money(data.totals.taxTotal) },
              { label: 'Grand total', value: money(data.totals.grandTotal) },
            ]}
          />
          <h4 className="mb-2 text-sm font-medium">By day</h4>
          <SimpleTable
            columns={['Date', 'Orders', 'Subtotal', 'Discount', 'Tax', 'Grand total']}
            rows={data.byDay.map((r: any) => [r.date, r.orders, money(r.subtotal), money(r.discountTotal), money(r.taxTotal), money(r.grandTotal)])}
          />
          <h4 className="mb-2 mt-4 text-sm font-medium">By order type</h4>
          <SimpleTable columns={['Type', 'Orders', 'Grand total']} rows={data.byOrderType.map((r: any) => [r.type, r.orders, money(r.grandTotal)])} />
          <h4 className="mb-2 mt-4 text-sm font-medium">By payment method</h4>
          <SimpleTable columns={['Method', 'Amount']} rows={data.byPaymentMethod.map((r: any) => [r.method, money(r.amount)])} />
        </>
      );
    case 'tax':
      return (
        <>
          <StatRow stats={[{ label: 'Taxable amount', value: money(data.totals.taxableAmount) }, { label: 'Tax collected', value: money(data.totals.taxAmount) }]} />
          <SimpleTable
            columns={['Tax', 'Rate %', 'Taxable amount', 'Tax amount']}
            rows={data.byTax.map((r: any) => [r.taxName, r.ratePercent, money(r.taxableAmount), money(r.taxAmount)])}
          />
        </>
      );
    case 'inventory':
      return (
        <>
          <StatRow stats={[{ label: 'Total value', value: money(data.totalValue) }, { label: 'Low stock items', value: String(data.lowStockCount) }]} />
          <SimpleTable
            columns={['Ingredient', 'Stock', 'Unit cost', 'Value', 'Reorder level', 'Low stock?']}
            rows={data.items.map((i: any) => [
              i.name,
              `${i.currentStock} ${i.unit}`,
              money(i.unitCost),
              money(i.value),
              `${i.reorderLevel} ${i.unit}`,
              i.isLowStock ? 'Yes' : 'No',
            ])}
          />
        </>
      );
    case 'purchases':
      return (
        <>
          <StatRow stats={[{ label: 'Purchase orders', value: String(data.totalOrders) }, { label: 'Grand total', value: money(data.grandTotal) }]} />
          <h4 className="mb-2 text-sm font-medium">By supplier</h4>
          <SimpleTable columns={['Supplier', 'Orders', 'Total']} rows={data.bySupplier.map((r: any) => [r.supplier, r.orders, money(r.total)])} />
          <h4 className="mb-2 mt-4 text-sm font-medium">By status</h4>
          <SimpleTable columns={['Status', 'Count']} rows={data.byStatus.map((r: any) => [r.status, r.count])} />
        </>
      );
    case 'stock-audit-variance':
      return (
        <>
          <StatRow stats={[{ label: 'Net variance value', value: money(data.totalVarianceValue) }, { label: 'Audits', value: String(data.audits.length) }]} />
          {data.audits.map((audit: any) => (
            <div key={audit.id} className="mb-4 rounded-md border border-border p-3">
              <p className="mb-2 text-sm font-medium">
                {new Date(audit.completedAt).toLocaleString()} · started by {audit.startedBy} · net {money(audit.netVarianceValue)}
              </p>
              <SimpleTable
                columns={['Ingredient', 'System qty', 'Counted qty', 'Variance qty', 'Variance value']}
                rows={audit.items.map((i: any) => [
                  i.ingredientName,
                  `${i.systemQuantity} ${i.unit}`,
                  i.countedQuantity !== null ? `${i.countedQuantity} ${i.unit}` : '—',
                  `${i.varianceQuantity} ${i.unit}`,
                  money(i.varianceValue),
                ])}
              />
            </div>
          ))}
        </>
      );
    case 'gift-card-liability':
      return (
        <>
          <StatRow
            stats={[
              { label: 'Total liability', value: money(data.totalLiability) },
              { label: 'Active cards', value: String(data.activeCount) },
              { label: 'Expiring within 30 days', value: String(data.expiringSoonCount) },
            ]}
          />
          <SimpleTable
            columns={['Code', 'Current balance', 'Initial balance', 'Issued', 'Expires']}
            rows={data.cards.map((c: any) => [
              c.code,
              money(c.currentBalance),
              money(c.initialBalance),
              new Date(c.issuedAt).toLocaleDateString(),
              c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : '—',
            ])}
          />
        </>
      );
    case 'expenses':
      return (
        <>
          <StatRow stats={[{ label: 'Total (approved)', value: money(data.total) }, { label: 'Count', value: String(data.count) }]} />
          <SimpleTable columns={['Category', 'Total', 'Count']} rows={data.byCategory.map((r: any) => [r.category, money(r.total), r.count])} />
        </>
      );
    case 'loyalty':
      return (
        <>
          <StatRow stats={[{ label: 'Points earned', value: String(data.pointsEarned) }, { label: 'Points redeemed', value: String(data.pointsRedeemed) }]} />
          <h4 className="mb-2 text-sm font-medium">Tier distribution</h4>
          <SimpleTable columns={['Tier', 'Customers']} rows={data.tierDistribution.map((r: any) => [r.tier, r.customerCount])} />
          <h4 className="mb-2 mt-4 text-sm font-medium">Top customers</h4>
          <SimpleTable
            columns={['Name', 'Phone', 'Points', 'Tier']}
            rows={data.topCustomers.map((c: any) => [c.name, c.phone, c.loyaltyPoints, c.tier?.name ?? '—'])}
          />
        </>
      );
    default:
      return null;
  }
}

export default function ReportsPage() {
  const [active, setActive] = useState<ReportKey>('sales');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const report = REPORTS.find((r) => r.key === active)!;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['reports', active, from, to],
    queryFn: async () =>
      (
        await api.get(report.endpoint, {
          params: report.dateRanged ? { from: from || undefined, to: to || undefined } : undefined,
        })
      ).data,
  });

  const handleDownload = () => {
    if (!data) return;
    const csv = getReportCsvData(active, data);
    if (!csv) return;
    const dateStr = from && to ? `_${from}_${to}` : from ? `_from_${from}` : '';
    downloadCsv(`report_${active}${dateStr}.csv`, csv.columns, csv.rows);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Reports</h2>
        <p className="text-muted-foreground">Operational and financial reports across the current branch.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {REPORTS.map((r) => (
          <Button key={r.key} size="sm" variant={active === r.key ? 'default' : 'outline'} onClick={() => setActive(r.key)}>
            {r.label}
          </Button>
        ))}
      </div>

      {report.dateRanged && (
        <div className="flex items-end gap-3">
          <div className="space-y-1.5">
            <Label>From</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>{report.label}</CardTitle>
          {data && (
            <Button size="sm" variant="outline" onClick={handleDownload}>
              <Download className="mr-2 h-4 w-4" />
              Download CSV
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : isError ? (
            <p className="text-sm text-destructive">Could not load this report.</p>
          ) : (
            <ReportBody reportKey={active} data={data} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
