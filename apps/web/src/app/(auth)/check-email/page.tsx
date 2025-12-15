'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Mail, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

function CheckEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { user } = useAuthStore();
  // Get email from URL param or from auth store
  const email = searchParams.get('email') || user?.email || '';
  const reason = searchParams.get('reason');

  const resendMutation = useMutation({
    mutationFn: async (email: string) => {
      return api.post<{ success: boolean; message: string }>('/auth/resend-verification', { email });
    },
    onSuccess: () => {
      toast({
        title: 'Verification email sent',
        description: 'Please check your inbox for the verification link.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to resend',
        description: error.message || 'Could not resend verification email.',
        variant: 'destructive',
      });
    },
  });

  const handleResend = () => {
    if (email) {
      resendMutation.mutate(email);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Mail className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>
            {reason === 'email_not_verified' 
              ? 'Email verification required' 
              : 'Check your email'}
          </CardTitle>
          <CardDescription>
            {reason === 'email_not_verified' ? (
              <>
                Please verify your email address to access the dashboard.
                {email && (
                  <> We've sent a verification link to <strong>{email}</strong></>
                )}
              </>
            ) : (
              <>
                We've sent a verification link to <strong>{email || 'your email'}</strong>
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>Click the link in the email to verify your account and complete registration.</p>
            <p className="text-xs">The link will expire in 24 hours.</p>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              onClick={handleResend}
              disabled={resendMutation.isPending || !email}
              variant="outline"
              className="w-full"
            >
              {resendMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Resend verification email
                </>
              )}
            </Button>

            <Button
              onClick={() => router.push('/login')}
              variant="ghost"
              className="w-full"
            >
              Back to login
            </Button>
          </div>

          <div className="pt-4 border-t text-center text-xs text-muted-foreground">
            <p>Didn't receive the email? Check your spam folder or try resending.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CheckEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <CheckEmailContent />
    </Suspense>
  );
}

