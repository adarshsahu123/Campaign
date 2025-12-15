'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, CheckCircle2, XCircle, Mail } from 'lucide-react';

export const dynamic = 'force-dynamic';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { setAuth } = useAuthStore();
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');

  useEffect(() => {
    const tokenParam = searchParams.get('token');
    if (tokenParam) {
      setToken(tokenParam);
      verifyMutation.mutate({ token: tokenParam });
    } else {
      setStatus('error');
    }
  }, [searchParams]);

  const verifyMutation = useMutation({
    mutationFn: async (data: { token: string }) => {
      return api.post<{
        success: boolean;
        message: string;
        user?: any;
        tenant?: any;
        workspace?: any;
        tokens?: { accessToken: string; refreshToken: string };
      }>('/auth/verify-email', data);
    },
    onSuccess: async (response) => {
      setStatus('success');
      
      // The API now returns tokens and user data after verification
      // API client returns the JSON directly, not wrapped in 'data'
      if (response?.tokens && response?.user) {
        toast({
          title: 'Email verified!',
          description: 'Your email has been successfully verified. Redirecting to dashboard...',
        });
        
        // Set auth state with tokens from API response
        setAuth({
          user: response.user,
          tenant: response.tenant,
          workspace: response.workspace,
          tokens: response.tokens,
        });
        
        // Clean up temporary storage
        if (typeof window !== 'undefined') {
          localStorage.removeItem('pendingAuth');
        }
        
        // Redirect to dashboard
        setTimeout(() => {
          router.push('/dashboard');
        }, 1000);
      } else {
        // Fallback: API didn't return tokens (shouldn't happen, but handle gracefully)
        console.error('[Verify Email] Unexpected response structure:', response);
        toast({
          title: 'Email verified!',
          description: 'Please log in to access your account.',
        });
        setTimeout(() => {
          router.push('/login?verified=true');
        }, 1500);
      }
    },
    onError: (error: any) => {
      setStatus('error');
      toast({
        title: 'Verification failed',
        description: error.message || 'Invalid or expired verification token.',
        variant: 'destructive',
      });
    },
  });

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

  if (status === 'verifying') {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
            <CardTitle>Verifying your email</CardTitle>
            <CardDescription>Please wait while we verify your email address...</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/20">
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle>Email verified!</CardTitle>
            <CardDescription>Your email has been successfully verified.</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground">Redirecting to dashboard...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <XCircle className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle>Verification failed</CardTitle>
          <CardDescription>
            The verification link is invalid or has expired.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center text-sm text-muted-foreground">
            <p>You can request a new verification email or contact support if you continue to have issues.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => router.push('/login')}
              variant="outline"
              className="w-full"
            >
              Back to Login
            </Button>
            <Button
              onClick={() => {
                const email = prompt('Enter your email address:');
                if (email) {
                  resendMutation.mutate(email);
                }
              }}
              disabled={resendMutation.isPending}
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
                  Resend Verification Email
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  );
}

