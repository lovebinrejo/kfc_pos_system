import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useTerminalSessionStore } from '@/stores/terminalSessionStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface TerminalOption {
  id: string;
  name: string;
  code: string;
  branch: { name: string };
}

interface CashMovement {
  id: string;
  type: string;
  amount: string;
  reason: string | null;
  createdAt: string;
}

interface ShiftDetail {
  id: string;
  status: string;
  openedAt: string;
  openingCash: string;
  closingCashExpected: string | null;
  closingCashCounted: string | null;
  variance: string | null;
  cashier: { name: string };
  cashMovements: CashMovement[];
}

export default function CashDeskPage() {
  const queryClient = useQueryClient();
  const { terminalId, shiftId, setTerminal, setShift, clearShift } = useTerminalSessionStore();

  const [openingCash, setOpeningCash] = useState('100');
  const [movementType, setMovementType] = useState<'CASH_IN' | 'CASH_OUT' | 'PETTY_EXPENSE'>('CASH_IN');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('');
  const [closingCashCounted, setClosingCashCounted] = useState('');
  const [officerCode, setOfficerCode] = useState('');
  const [officerPin, setOfficerPin] = useState('');
  const [needsOfficerApproval, setNeedsOfficerApproval] = useState(false);

  const { data: terminals } = useQuery({
    queryKey: ['terminals'],
    queryFn: async () => (await api.get<TerminalOption[]>('/terminals')).data,
  });

  const { data: openShift, isLoading: loadingOpenShift } = useQuery({
    queryKey: ['open-shift', terminalId],
    queryFn: async () => (await api.get<ShiftDetail | null>(`/shifts/terminal/${terminalId}/open`)).data,
    enabled: !!terminalId,
  });

  const activeShiftId = openShift?.id ?? shiftId;
  const { data: shift } = useQuery({
    queryKey: ['shift', activeShiftId],
    queryFn: async () => (await api.get<ShiftDetail>(`/shifts/${activeShiftId}`)).data,
    enabled: !!activeShiftId,
  });

  const openShiftMutation = useMutation({
    mutationFn: () => api.post('/shifts/open', { terminalId, openingCash: Number(openingCash) }),
    onSuccess: (res) => {
      setShift(res.data.id);
      toast.success('Shift opened');
      queryClient.invalidateQueries({ queryKey: ['open-shift', terminalId] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not open shift')),
  });

  const addMovement = useMutation({
    mutationFn: () =>
      api.post(`/shifts/${activeShiftId}/cash-movements`, {
        type: movementType,
        amount: Number(movementAmount),
        reason: movementReason || undefined,
      }),
    onSuccess: () => {
      toast.success('Cash movement recorded');
      setMovementAmount('');
      setMovementReason('');
      queryClient.invalidateQueries({ queryKey: ['shift', activeShiftId] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not record movement')),
  });

  const closeShiftMutation = useMutation({
    mutationFn: () =>
      api.post(`/shifts/${activeShiftId}/close`, {
        closingCashCounted: Number(closingCashCounted),
        officerCredential: needsOfficerApproval ? { employeeCode: officerCode, pin: officerPin } : undefined,
      }),
    onSuccess: () => {
      toast.success('Shift closed');
      clearShift();
      setClosingCashCounted('');
      setNeedsOfficerApproval(false);
      queryClient.invalidateQueries({ queryKey: ['open-shift', terminalId] });
    },
    onError: (err) => {
      if (err && typeof err === 'object' && 'response' in err) {
        const response = (err as { response?: { data?: { error?: { code?: string } } } }).response;
        if (response?.data?.error?.code === 'OFFICER_APPROVAL_REQUIRED') {
          setNeedsOfficerApproval(true);
          toast.error('Cash variance requires officer approval — enter officer PIN and try again');
          return;
        }
      }
      toast.error(extractErrorMessage(err, 'Could not close shift'));
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Cash Desk</h2>
        <p className="text-muted-foreground">Open and close terminal shifts, track cash movements.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Terminal</CardTitle>
        </CardHeader>
        <CardContent>
          <select
            className="flex h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={terminalId ?? ''}
            onChange={(e) => setTerminal(e.target.value)}
          >
            <option value="">Select a terminal...</option>
            {terminals?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.branch.name} — {t.name} ({t.code})
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {terminalId && !loadingOpenShift && !openShift && (
        <Card>
          <CardHeader>
            <CardTitle>Open shift</CardTitle>
            <CardDescription>Enter the starting cash float for this terminal.</CardDescription>
          </CardHeader>
          <CardContent className="flex items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="openingCash">Opening cash</Label>
              <Input id="openingCash" type="number" step="0.01" value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} />
            </div>
            <Button onClick={() => openShiftMutation.mutate()} disabled={openShiftMutation.isPending}>
              Open shift
            </Button>
          </CardContent>
        </Card>
      )}

      {shift && shift.status === 'OPEN' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Shift in progress</CardTitle>
              <CardDescription>
                Opened by {shift.cashier.name} at {new Date(shift.openedAt).toLocaleString()} · opening cash ${shift.openingCash}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Time</th>
                      <th className="py-2 pr-4 font-medium">Type</th>
                      <th className="py-2 pr-4 font-medium">Amount</th>
                      <th className="py-2 pr-4 font-medium">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shift.cashMovements.map((m) => (
                      <tr key={m.id} className="border-b border-border last:border-0">
                        <td className="py-2 pr-4">{new Date(m.createdAt).toLocaleTimeString()}</td>
                        <td className="py-2 pr-4">{m.type}</td>
                        <td className="py-2 pr-4">${m.amount}</td>
                        <td className="py-2 pr-4">{m.reason ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Record cash movement</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <select
                  className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value as typeof movementType)}
                >
                  <option value="CASH_IN">Cash in</option>
                  <option value="CASH_OUT">Cash out</option>
                  <option value="PETTY_EXPENSE">Petty expense</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Amount</Label>
                <Input type="number" step="0.01" value={movementAmount} onChange={(e) => setMovementAmount(e.target.value)} className="w-32" />
              </div>
              <div className="space-y-1.5">
                <Label>Reason</Label>
                <Input value={movementReason} onChange={(e) => setMovementReason(e.target.value)} className="w-64" />
              </div>
              <Button onClick={() => addMovement.mutate()} disabled={!movementAmount || addMovement.isPending}>
                Add
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Close shift</CardTitle>
              <CardDescription>Count the drawer and enter the total.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label>Counted cash</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={closingCashCounted}
                    onChange={(e) => setClosingCashCounted(e.target.value)}
                    className="w-40"
                  />
                </div>
                <Button variant="destructive" onClick={() => closeShiftMutation.mutate()} disabled={!closingCashCounted || closeShiftMutation.isPending}>
                  Close shift
                </Button>
              </div>
              {needsOfficerApproval && (
                <div className="flex flex-wrap items-end gap-3 rounded-md border border-destructive/50 bg-destructive/5 p-3">
                  <div className="space-y-1.5">
                    <Label>Officer employee code</Label>
                    <Input value={officerCode} onChange={(e) => setOfficerCode(e.target.value)} className="w-40" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Officer PIN</Label>
                    <Input type="password" value={officerPin} onChange={(e) => setOfficerPin(e.target.value)} className="w-32" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
