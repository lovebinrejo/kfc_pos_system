import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { staffPinLoginSchema, type StaffPinLoginInput } from '@pos/shared';
import { api, extractErrorMessage } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/authStore';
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

export default function StaffPinLoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);

  const { data: terminals } = useQuery({
    queryKey: ['terminals'],
    queryFn: async () => (await api.get<TerminalOption[]>('/terminals')).data,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StaffPinLoginInput>({ resolver: zodResolver(staffPinLoginSchema) });

  const onSubmit = async (values: StaffPinLoginInput) => {
    try {
      const res = await api.post('/auth/staff/pin-login', values);
      setSession(res.data.accessToken, res.data.user);
      navigate('/staff/dashboard', { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'PIN login failed'));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Terminal PIN Login</CardTitle>
          <CardDescription>Fast cashier handoff at a POS terminal.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="terminalId">Terminal</Label>
              <select
                id="terminalId"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register('terminalId')}
              >
                <option value="">Select a terminal...</option>
                {terminals?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.branch.name} — {t.name} ({t.code})
                  </option>
                ))}
              </select>
              {errors.terminalId && <p className="text-xs text-destructive">{errors.terminalId.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="employeeCode">Employee Code</Label>
              <Input id="employeeCode" autoComplete="username" {...register('employeeCode')} />
              {errors.employeeCode && <p className="text-xs text-destructive">{errors.employeeCode.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pin">PIN</Label>
              <Input id="pin" type="password" inputMode="numeric" autoComplete="current-password" {...register('pin')} />
              {errors.pin && <p className="text-xs text-destructive">{errors.pin.message}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            <Link to="/staff/login" className="text-primary underline-offset-4 hover:underline">Back to email login</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
