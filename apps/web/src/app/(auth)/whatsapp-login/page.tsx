'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { OtpInput } from '@/components/ui/otp-input';
import { Loader2, MessageCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

const phoneSchema = z.object({
  phone: z.string().min(10, 'Phone number is required'),
});

const otpSchema = z.object({
  otp: z.string().length(6, 'OTP must be 6 digits').regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

type PhoneForm = z.infer<typeof phoneSchema>;
type OtpForm = z.infer<typeof otpSchema>;

export default function WhatsAppLoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const { toast } = useToast();
  const [phone, setPhone] = useState<string>('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otpSent, setOtpSent] = useState(false);

  const phoneForm = useForm<PhoneForm>({
    resolver: zodResolver(phoneSchema),
  });

  const otpForm = useForm<OtpForm>({
    resolver: zodResolver(otpSchema),
  });

  const sendOtpMutation = useMutation({
    mutationFn: async (data: { phone: string }) => {
      return api.post<{ success: boolean; message: string }>('/auth/whatsapp/send-otp', data);
    },
    onSuccess: () => {
      setOtpSent(true);
      setStep('otp');
      toast({
        title: 'OTP sent!',
        description: 'Please check your WhatsApp for the 6-digit code.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to send OTP',
        description: error.message || 'Could not send OTP. Please try again.',
        variant: 'destructive',
      });
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: async (data: { phone: string; otp: string }) => {
      return api.post<{
        user: any;
        tenant: any;
        workspace: any;
        tokens: { accessToken: string; refreshToken: string };
      }>('/auth/whatsapp/verify-otp', data);
    },
    onSuccess: (data) => {
      setAuth({
        user: data.user,
        tenant: data.tenant,
        workspace: data.workspace,
        tokens: data.tokens,
      });
      toast({
        title: 'Login successful!',
        description: `Welcome back, ${data.user.firstName || data.user.phone}!`,
      });
      router.push('/dashboard');
    },
    onError: (error: any) => {
      toast({
        title: 'Invalid OTP',
        description: error.message || 'The OTP you entered is incorrect. Please try again.',
        variant: 'destructive',
      });
      otpForm.reset();
    },
  });

  const onPhoneSubmit = (data: PhoneForm) => {
    setPhone(data.phone);
    sendOtpMutation.mutate({ phone: data.phone });
  };

  const onOtpSubmit = (data: OtpForm) => {
    verifyOtpMutation.mutate({ phone, otp: data.otp });
  };

  const handleResendOtp = () => {
    sendOtpMutation.mutate({ phone });
  };

  if (step === 'phone') {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-4 flex items-center gap-2">
              <MessageCircle className="h-6 w-6 text-primary" />
              <CardTitle>Login with WhatsApp</CardTitle>
            </div>
            <CardDescription>
              Enter your phone number to receive a login code via WhatsApp
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={phoneForm.handleSubmit(onPhoneSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+91 9876543210"
                  {...phoneForm.register('phone')}
                  disabled={sendOtpMutation.isPending}
                />
                {phoneForm.formState.errors.phone && (
                  <p className="text-sm text-destructive">
                    {phoneForm.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={sendOtpMutation.isPending}
              >
                {sendOtpMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending OTP...
                  </>
                ) : (
                  <>
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Send OTP
                  </>
                )}
              </Button>

              <div className="text-center text-sm">
                <Link
                  href="/login"
                  className="text-muted-foreground hover:text-primary inline-flex items-center gap-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back to email login
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-4 flex items-center gap-2">
            <MessageCircle className="h-6 w-6 text-primary" />
            <CardTitle>Enter OTP</CardTitle>
          </div>
          <CardDescription>
            We sent a 6-digit code to your WhatsApp ({phone})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={otpForm.handleSubmit(onOtpSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-center block">Enter 6-Digit OTP</Label>
              <OtpInput
                length={6}
                value={otpForm.watch('otp') || ''}
                onChange={(value) => otpForm.setValue('otp', value, { shouldValidate: true })}
                disabled={verifyOtpMutation.isPending}
              />
              {otpForm.formState.errors.otp && (
                <p className="text-sm text-destructive text-center">
                  {otpForm.formState.errors.otp.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={verifyOtpMutation.isPending}
            >
              {verifyOtpMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                'Verify & Login'
              )}
            </Button>

            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => setStep('phone')}
                className="text-muted-foreground hover:text-primary"
              >
                Change number
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={sendOtpMutation.isPending}
                className="text-primary hover:underline"
              >
                {sendOtpMutation.isPending ? 'Sending...' : 'Resend OTP'}
              </button>
            </div>

            <div className="text-center text-sm">
              <Link
                href="/login"
                className="text-muted-foreground hover:text-primary inline-flex items-center gap-1"
              >
                <ArrowLeft className="h-3 w-3" />
                Back to email login
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

