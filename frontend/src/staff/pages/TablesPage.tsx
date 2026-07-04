import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface TableRow {
  id: string;
  code: string;
  capacity: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING' | 'OUT_OF_SERVICE';
  zone: { name: string } | null;
}

const STATUS_STYLES: Record<TableRow['status'], string> = {
  AVAILABLE: 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400',
  OCCUPIED: 'bg-primary/10 border-primary/40 text-primary',
  RESERVED: 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-400',
  CLEANING: 'bg-muted border-border text-muted-foreground',
  OUT_OF_SERVICE: 'bg-destructive/10 border-destructive/40 text-destructive',
};

const NEXT_STATUS: Partial<Record<TableRow['status'], TableRow['status']>> = {
  CLEANING: 'AVAILABLE',
  RESERVED: 'AVAILABLE',
};

export default function TablesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [capacity, setCapacity] = useState('4');

  const { data: tables, isLoading } = useQuery({
    queryKey: ['tables'],
    queryFn: async () => (await api.get<TableRow[]>('/tables')).data,
    refetchInterval: 5000,
  });

  const createTable = useMutation({
    mutationFn: () => api.post('/tables', { code, capacity: Number(capacity) }),
    onSuccess: () => {
      toast.success('Table added');
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      setCode('');
      setShowForm(false);
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not create table')),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TableRow['status'] }) => api.patch(`/tables/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tables'] }),
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update table')),
  });

  const handleTableClick = (table: TableRow) => {
    if (table.status === 'AVAILABLE') {
      navigate(`/staff/pos?tableId=${table.id}`);
    } else if (table.status === 'OCCUPIED') {
      navigate(`/staff/pos?tableId=${table.id}`);
    } else if (NEXT_STATUS[table.status]) {
      updateStatus.mutate({ id: table.id, status: NEXT_STATUS[table.status]! });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Tables</h2>
          <p className="text-muted-foreground">Click an available table to start an order; click cleaning/reserved to free it up.</p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : 'Add table'}</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New table</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end gap-3">
            <div className="space-y-1.5">
              <Label>Code</Label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="T-05" className="w-32" />
            </div>
            <div className="space-y-1.5">
              <Label>Capacity</Label>
              <Input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} className="w-24" />
            </div>
            <Button onClick={() => createTable.mutate()} disabled={!code || createTable.isPending}>
              Create
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {tables?.map((table) => (
            <button
              key={table.id}
              onClick={() => handleTableClick(table)}
              className={cn('flex flex-col items-center gap-1 rounded-lg border-2 p-4 text-center transition-colors hover:opacity-80', STATUS_STYLES[table.status])}
            >
              <span className="text-lg font-bold">{table.code}</span>
              <span className="text-xs">{table.zone?.name}</span>
              <span className="text-xs font-medium uppercase">{table.status}</span>
              <span className="text-xs">Seats {table.capacity}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
