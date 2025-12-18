'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

export function WhatsAppSandboxVerify({ workspaceId }: { workspaceId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  const { data } = useQuery<{ verifiedPhones: string[] }>({
    queryKey: ['providers', 'whatsapp', 'sandbox', workspaceId],
    queryFn: async () => api.get(`/workspaces/${workspaceId}/providers/whatsapp/sandbox`),
    enabled: !!workspaceId,
  });

  const verifiedPhones = data?.verifiedPhones || [];
  const isVerified = useMemo(() => {
    const digits = phone.replace(/\D/g, '');
    return !!digits && verifiedPhones.some((p) => p.replace(/\D/g, '') === digits);
  }, [phone, verifiedPhones]);

  const sendOtpMutation = useMutation({
    mutationFn: async () =>
      api.post(`/workspaces/${workspaceId}/providers/whatsapp/sandbox/send-otp`, { phone }),
    onSuccess: () =>
      toast({
        title: 'OTP sent on WhatsApp',
      }),
    onError: (e: any) =>
      toast({
        title: 'Failed to send OTP',
        description: e?.message || 'Please try again',
        variant: 'destructive',
      }),
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async () =>
      api.post(`/workspaces/${workspaceId}/providers/whatsapp/sandbox/verify-otp`, { phone, otp }),
    onSuccess: () => {
      toast({
        title: 'Phone verified for WhatsApp sandbox',
      });
      setOtp('');
      queryClient.invalidateQueries({ queryKey: ['providers', 'whatsapp', 'sandbox', workspaceId] });
    },
    onError: (e: any) =>
      toast({
        title: 'Invalid OTP',
        description: e?.message || 'Please try again',
        variant: 'destructive',
      }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Badge variant={verifiedPhones.length > 0 ? 'success' : 'outline'}>
          Verified phones: {verifiedPhones.length}
        </Badge>
        {isVerified ? <Badge variant="success">This phone is verified</Badge> : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="wa-sandbox-phone">Your mobile number (receive test messages)</Label>
        <Input
          id="wa-sandbox-phone"
          placeholder="+91XXXXXXXXXX"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          In trial sandbox, WhatsApp campaigns can only be sent to OTP-verified phone numbers.
        </p>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!phone || sendOtpMutation.isPending}
          onClick={() => sendOtpMutation.mutate()}
        >
          Send OTP
        </Button>
        <Input
          placeholder="6-digit OTP"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          className="max-w-[160px]"
        />
        <Button
          type="button"
          disabled={!phone || otp.length !== 6 || verifyOtpMutation.isPending}
          onClick={() => verifyOtpMutation.mutate()}
        >
          Verify
        </Button>
      </div>
    </div>
  );
}


