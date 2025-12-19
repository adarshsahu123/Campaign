'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, ArrowRight, Eye, EyeOff, AlertCircle, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import { Separator } from '@/components/ui/separator';

// Mark page as dynamic to prevent static generation
export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, hasHydrated } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState('');
  const { login, isLoading } = useAuth();

  // Check for session expiry or other messages
  useEffect(() => {
    const reason = searchParams.get('reason');
    if (reason === 'session_expired') {
      setSessionExpiredMsg('Your session has expired. Please log in again.');
      // Clear the message after 5 seconds
      setTimeout(() => setSessionExpiredMsg(''), 5000);
    }
  }, [searchParams]);

  // Handle auto-login after email verification
  useEffect(() => {
    const autoLogin = searchParams.get('autoLogin');
    const verified = searchParams.get('verified');
    
    if (autoLogin === 'true' && verified === 'true') {
      const accessToken = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');
      const pendingAuthStr = localStorage.getItem('pendingAuth');
      
      if (accessToken && refreshToken && pendingAuthStr) {
        try {
          const pendingAuth = JSON.parse(pendingAuthStr);
          const { setAuth } = useAuthStore.getState();
          
          // CRITICAL: Ensure tokens are in localStorage BEFORE setting auth
          // This prevents race conditions where API calls happen before tokens are available
          if (typeof window !== 'undefined') {
            localStorage.setItem('accessToken', accessToken);
            localStorage.setItem('refreshToken', refreshToken);
          }
          
          // Set auth with stored registration data
          // This will also store tokens in localStorage (via setAuth)
          setAuth({
            user: pendingAuth.user,
            tenant: pendingAuth.tenant,
            workspace: pendingAuth.workspace,
            tokens: { accessToken, refreshToken },
          });
          
          // IMPORTANT: Only clear pendingAuth, NOT the tokens!
          // Tokens must stay in localStorage for API calls to work
          localStorage.removeItem('pendingAuth');
          
          // Small delay to ensure state is fully set and persisted before redirect
          // This prevents components from making API calls before auth is ready
          setTimeout(() => {
            router.replace('/dashboard');
          }, 150);
        } catch (error) {
          console.error('Failed to restore auth:', error);
          // Clear stored data on error
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('pendingAuth');
        }
      }
    }
  }, [searchParams, router]);

  // Get invite token from URL
  const inviteToken = searchParams.get('invite') || searchParams.get('inviteToken');

  // Redirect if already authenticated
  useEffect(() => {
    if (hasHydrated && isAuthenticated) {
      // If there's an invite token, redirect to accept-invitation page
      if (inviteToken) {
        router.replace(`/accept-invitation?invite=${encodeURIComponent(inviteToken)}`);
      } else {
        router.replace('/dashboard');
      }
    }
  }, [isAuthenticated, hasHydrated, inviteToken, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (data: LoginForm) => {
    login(data, inviteToken || undefined);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-heading font-bold mb-2">Welcome back</h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Sign in to your VIZIQO account
        </p>
      </div>

      {/* Session expired message */}
      {sessionExpiredMsg && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-900">{sessionExpiredMsg}</p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
            window.location.href = `${apiUrl}/api/v1/auth/google`;
          }}
        >
          Continue with Google
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
            window.location.href = `${apiUrl}/api/v1/auth/linkedin`;
          }}
        >
          Continue with LinkedIn
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">or</span>
        <Separator className="flex-1" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label htmlFor="email" className="text-sm font-medium mb-2 block">
              Email address
            </label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              icon={<Mail className="w-4 h-4" />}
              {...register('email')}
              error={errors.email?.message}
            />
          </div>

          <div>
            <label htmlFor="password" className="text-sm font-medium mb-2 block">
              Password
            </label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                icon={<Lock className="w-4 h-4" />}
                {...register('password')}
                error={errors.password?.message}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0 text-sm">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="rounded" />
            <span className="text-muted-foreground">Remember me</span>
          </label>
          <Link
            href="/forgot-password"
            className="text-primary hover:underline font-medium text-sm"
          >
            Forgot password?
          </Link>
        </div>

        <div className="text-center">
          <Link
            href="/whatsapp-login"
            className="text-sm text-primary hover:underline inline-flex items-center gap-1"
          >
            <MessageCircle className="h-3 w-3" />
            Login with WhatsApp OTP
          </Link>
        </div>

        <Button
          type="submit"
          variant="gradient"
          size="lg"
          className="w-full"
          disabled={isLoading}
        >
          {isLoading ? (
            'Signing in...'
          ) : (
            <>
              Sign in
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>

      <div className="text-center text-sm text-muted-foreground">
        Don't have an account?{' '}
        <Link href="/register" className="text-primary font-medium hover:underline">
          Sign up for free
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-heading font-bold mb-2">Welcome back</h1>
          <p className="text-muted-foreground">
            Sign in to your VIZIQO account
          </p>
        </div>
        <div className="text-center py-8">
          <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
        </div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}

