import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { customerApi } from '@/lib/customerApiClient';
import { extractErrorMessage } from '@/lib/apiClient';
import { useCustomerAuthStore } from '@/stores/customerAuthStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function CustomerLoginPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setSession = useCustomerAuthStore((s) => s.setSession);

  const requestOtp = async () => {
    setSubmitting(true);
    try {
      const res = await customerApi.post('/auth/customer/otp/request', { phone, purpose: 'CUSTOMER_LOGIN' });
      setOtpSent(true);
      setDevOtp(res.data.devOtp ?? null);
      toast.success('OTP sent');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not send OTP'));
    } finally {
      setSubmitting(false);
    }
  };

  const verifyOtp = async () => {
    setSubmitting(true);
    try {
      const res = await customerApi.post('/auth/customer/otp/verify', { phone, code, purpose: 'CUSTOMER_LOGIN' });
      setSession(res.data.accessToken, res.data.customer);
      toast.success('Logged in');
      navigate('/order/menu', { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Incorrect OTP'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Customer Login</CardTitle>
          <CardDescription>Sign in with your phone number.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone number</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={otpSent} />
          </div>

          {otpSent && (
            <div className="space-y-1.5">
              <Label htmlFor="code">OTP code</Label>
              <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} />
              {devOtp && <p className="text-xs text-muted-foreground">Dev mode OTP: {devOtp}</p>}
            </div>
          )}

          {!otpSent ? (
            <Button className="w-full" disabled={submitting || !phone} onClick={requestOtp}>
              Send OTP
            </Button>
          ) : (
            <Button className="w-full" disabled={submitting || code.length !== 6} onClick={verifyOtp}>
              Verify & sign in
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
