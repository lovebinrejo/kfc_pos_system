import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Permission } from '@pos/shared';

interface AttendanceRecord {
  id: string;
  clockInAt: string;
  clockOutAt: string | null;
  user?: { name: string; employeeCode: string };
}

interface MyAttendance {
  isClockedIn: boolean;
  records: AttendanceRecord[];
}

function formatDuration(clockInAt: string, clockOutAt: string | null) {
  const start = new Date(clockInAt).getTime();
  const end = clockOutAt ? new Date(clockOutAt).getTime() : Date.now();
  const minutes = Math.round((end - start) / 60000);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

export default function AttendancePage() {
  const queryClient = useQueryClient();
  const canViewTeam = useAuthStore((s) => s.hasPermission(Permission.USER_MANAGE));

  const { data: mine, isLoading: loadingMine } = useQuery({
    queryKey: ['attendance', 'me'],
    queryFn: async () => (await api.get<MyAttendance>('/attendance/me')).data,
  });

  const { data: team, isLoading: loadingTeam } = useQuery({
    queryKey: ['attendance', 'team'],
    queryFn: async () => (await api.get<AttendanceRecord[]>('/attendance')).data,
    enabled: canViewTeam,
  });

  const clockIn = useMutation({
    mutationFn: () => api.post('/attendance/clock-in'),
    onSuccess: () => {
      toast.success('Clocked in');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not clock in')),
  });

  const clockOut = useMutation({
    mutationFn: () => api.post('/attendance/clock-out'),
    onSuccess: () => {
      toast.success('Clocked out');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not clock out')),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Attendance</h2>
        <p className="text-muted-foreground">Clock in and out for your shift; managers can review the branch timesheet below.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>My attendance</CardTitle>
          {!loadingMine &&
            (mine?.isClockedIn ? (
              <Button variant="destructive" onClick={() => clockOut.mutate()} disabled={clockOut.isPending}>
                Clock out
              </Button>
            ) : (
              <Button onClick={() => clockIn.mutate()} disabled={clockIn.isPending}>
                Clock in
              </Button>
            ))}
        </CardHeader>
        <CardContent>
          {loadingMine ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Clock in</th>
                    <th className="py-2 pr-4 font-medium">Clock out</th>
                    <th className="py-2 pr-4 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {mine?.records.map((r) => (
                    <tr key={r.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4">{new Date(r.clockInAt).toLocaleString()}</td>
                      <td className="py-2 pr-4">{r.clockOutAt ? new Date(r.clockOutAt).toLocaleString() : 'Still clocked in'}</td>
                      <td className="py-2 pr-4">{formatDuration(r.clockInAt, r.clockOutAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {canViewTeam && (
        <Card>
          <CardHeader>
            <CardTitle>Branch timesheet</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTeam ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Staff</th>
                      <th className="py-2 pr-4 font-medium">Clock in</th>
                      <th className="py-2 pr-4 font-medium">Clock out</th>
                      <th className="py-2 pr-4 font-medium">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {team?.map((r) => (
                      <tr key={r.id} className="border-b border-border last:border-0">
                        <td className="py-2 pr-4">
                          {r.user?.name} <span className="text-xs text-muted-foreground">({r.user?.employeeCode})</span>
                        </td>
                        <td className="py-2 pr-4">{new Date(r.clockInAt).toLocaleString()}</td>
                        <td className="py-2 pr-4">{r.clockOutAt ? new Date(r.clockOutAt).toLocaleString() : 'Still clocked in'}</td>
                        <td className="py-2 pr-4">{formatDuration(r.clockInAt, r.clockOutAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
