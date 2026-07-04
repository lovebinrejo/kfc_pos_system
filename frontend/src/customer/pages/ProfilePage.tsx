import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { updateCustomerProfileSchema, type UpdateCustomerProfileInput } from '@pos/shared';
import { customerApi } from '@/lib/customerApiClient';
import { extractErrorMessage } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ProfileData {
  name: string;
  phone: string;
  email: string | null;
  dob: string | null;
  gender: string | null;
  smsMarketingOptIn: boolean;
  whatsappMarketingOptIn: boolean;
  emailOptIn: boolean;
}

export default function ProfilePage() {
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ['customer-me'],
    queryFn: async () => (await customerApi.get<ProfileData>('/customer/me')).data,
  });

  const { register, handleSubmit, reset } = useForm<UpdateCustomerProfileInput>({
    resolver: zodResolver(updateCustomerProfileSchema),
  });

  useEffect(() => {
    if (profile) {
      reset({
        name: profile.name,
        email: profile.email ?? undefined,
        gender: profile.gender ?? undefined,
        smsMarketingOptIn: profile.smsMarketingOptIn,
        whatsappMarketingOptIn: profile.whatsappMarketingOptIn,
        emailOptIn: profile.emailOptIn,
      });
    }
  }, [profile, reset]);

  const updateProfile = useMutation({
    mutationFn: (values: UpdateCustomerProfileInput) => customerApi.patch('/customer/me', values),
    onSuccess: () => {
      toast.success('Profile updated');
      queryClient.invalidateQueries({ queryKey: ['customer-me'] });
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Could not update profile')),
  });

  if (!profile) return <p className="text-sm text-muted-foreground">Loading...</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your profile</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit((values) => updateProfile.mutate(values))} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Phone (cannot be changed)</Label>
            <Input value={profile.phone} disabled />
          </div>
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input {...register('name')} />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" {...register('email')} />
          </div>
          <div className="space-y-1.5">
            <Label>Gender</Label>
            <Input {...register('gender')} />
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('smsMarketingOptIn')} /> SMS offers
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('whatsappMarketingOptIn')} /> WhatsApp offers
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('emailOptIn')} /> Email offers
            </label>
          </div>
          <Button type="submit" disabled={updateProfile.isPending}>
            Save changes
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
