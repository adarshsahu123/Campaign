'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';

interface LoginDto {
  email: string;
  password: string;
}

interface RegisterDto {
  email: string;
  password: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  companyName?: string;
}

export function useAuth() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setAuth, logout: logoutStore } = useAuthStore();
  const { toast } = useToast();

  const loginMutation = useMutation({
    mutationFn: async (data: LoginDto) => {
      return api.post<{
        user: any;
        tenant: any;
        workspace: any;
        tokens: { accessToken: string; refreshToken: string };
      }>('/auth/login', data);
    },
    onSuccess: (data) => {
      setAuth({
        user: data.user,
        tenant: data.tenant,
        workspace: data.workspace,
        tokens: data.tokens,
      });
      toast({
        title: 'Welcome back!',
        description: `Logged in as ${data.user.email}`,
      });
      router.push('/dashboard');
    },
    onError: (error: any) => {
      // Handle enhanced error responses from backend
      const errorData = error.response?.data;
      
      if (errorData?.action === 'REGISTER') {
        // Account doesn't exist - suggest registration
        const message = errorData.message || 'No account found with this email';
        const hint = errorData.hint || '';
        
        toast({
          title: '❌ Account not found',
          description: `${message}. ${hint}`,
          variant: 'destructive',
        });
        
        // Auto-suggest registration after a short delay
        setTimeout(() => {
          if (confirm('Would you like to create a new account?')) {
            router.push('/register');
          }
        }, 1500);
      } else if (errorData?.action === 'RETRY') {
        // Wrong password
        const message = errorData.message || 'Incorrect password';
        const hint = errorData.hint || '';
        
        toast({
          title: '❌ Login failed',
          description: `${message}. ${hint}`,
          variant: 'destructive',
        });
      } else {
        // Generic error
        toast({
          title: '❌ Login failed',
          description: error.message || 'Please check your credentials and try again',
          variant: 'destructive',
        });
      }
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterDto) => {
      return api.post<{
        user: any;
        tenant: any;
        workspace: any;
        tokens: { accessToken: string; refreshToken: string };
      }>('/auth/register', data);
    },
    onSuccess: (data) => {
      // Store full registration data temporarily for auto-login after email verification
      if (typeof window !== 'undefined') {
        localStorage.setItem('accessToken', data.tokens.accessToken);
        localStorage.setItem('refreshToken', data.tokens.refreshToken);
        // Store full registration data for auto-login
        localStorage.setItem('pendingAuth', JSON.stringify({
          user: data.user,
          tenant: data.tenant,
          workspace: data.workspace,
        }));
      }
      
      toast({
        title: 'Account created!',
        description: 'Please check your email to verify your account.',
      });
      
      // Redirect to check-email page instead of dashboard
      router.push(`/check-email?email=${encodeURIComponent(data.user.email)}`);
    },
    onError: (error: any) => {
      toast({
        title: 'Registration failed',
        description: error.message || 'Could not create account',
        variant: 'destructive',
      });
    },
  });

  const logout = () => {
    logoutStore();
    queryClient.clear();
    router.push('/login');
    toast({
      title: 'Logged out',
      description: 'You have been logged out successfully',
    });
  };

  return {
    login: loginMutation.mutate,
    register: registerMutation.mutate,
    logout,
    isLoading: loginMutation.isPending || registerMutation.isPending,
  };
}

