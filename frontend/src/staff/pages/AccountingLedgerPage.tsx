import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface JournalLine {
  id: string;
  accountCode: string;
  debit: string;
  credit: string;
}

interface JournalEntryRow {
  id: string;
  entryDate: string;
  referenceType: string;
  referenceId: string;
  description: string;
  lines: JournalLine[];
}

export default function AccountingLedgerPage() {
  const { data: entries, isLoading } = useQuery({
    queryKey: ['journal-entries'],
    queryFn: async () => (await api.get<JournalEntryRow[]>('/accounting/journal')).data,
  });

  const downloadCsv = async () => {
    try {
      const res = await api.get('/accounting/journal/export.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'journal-entries.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not export the ledger'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Accounting Ledger</h2>
        <p className="text-muted-foreground">Every journal entry auto-posted from sales, purchases, expenses, returns, and stock audits.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Journal entries</CardTitle>
          <Button size="sm" variant="outline" onClick={downloadCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-3">
              {entries?.map((entry) => {
                const totalDebit = entry.lines.reduce((sum, l) => sum + Number(l.debit), 0);
                return (
                  <div key={entry.id} className="rounded-md border border-border p-3">
                    <div className="flex items-center justify-between">
                      <p className="font-medium">
                        {entry.description} <span className="text-xs text-muted-foreground uppercase">({entry.referenceType})</span>
                      </p>
                      <p className="text-xs text-muted-foreground">{new Date(entry.entryDate).toLocaleString()}</p>
                    </div>
                    <table className="mt-2 w-full text-left text-sm">
                      <thead className="text-muted-foreground">
                        <tr>
                          <th className="py-1 pr-4 font-medium">Account</th>
                          <th className="py-1 pr-4 font-medium">Debit</th>
                          <th className="py-1 pr-4 font-medium">Credit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.lines.map((line) => (
                          <tr key={line.id}>
                            <td className="py-1 pr-4">{line.accountCode}</td>
                            <td className="py-1 pr-4">{Number(line.debit) > 0 ? Number(line.debit).toFixed(2) : ''}</td>
                            <td className="py-1 pr-4">{Number(line.credit) > 0 ? Number(line.credit).toFixed(2) : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-1 text-xs text-muted-foreground">Balanced at ${totalDebit.toFixed(2)}</p>
                  </div>
                );
              })}
              {entries?.length === 0 && <p className="text-sm text-muted-foreground">No journal entries yet.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
