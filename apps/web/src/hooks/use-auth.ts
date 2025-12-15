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
    mutationFn: async ({ data, inviteToken }: { data: LoginDto; inviteToken?: string }) => {
      return api.post<{
        user: any;
        tenant: any;
        workspace: any;
        tokens: { accessToken: string; refreshToken: string };
      }>('/auth/login', data);
    },
    onSuccess: (data, variables) => {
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
      
      // Check if there's an invite token
      if (variables.inviteToken) {
        // Redirect to accept invitation page
        router.push(`/accept-invitation?invite=${encodeURIComponent(variables.inviteToken)}`);
      } else {
        router.push('/dashboard');
      }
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
    mutationFn: async ({ data, inviteToken }: { data: RegisterDto; inviteToken?: string }) => {
      const url = inviteToken 
        ? `/auth/register?invite=${encodeURIComponent(inviteToken)}`
        : '/auth/register';
      return api.post<{
        user: any;
        tenant: any;
        workspace: any;
        tokens: { accessToken: string; refreshToken: string };
        isInvited?: boolean;
      }>(url, data);
    },
    onSuccess: (data) => {
      // Check if this is an invitation registration (has tokens)
      if (data.tokens && data.isInvited) {
        // Invitation flow: Auto-verified, tokens provided immediately
        setAuth({
          user: data.user,
          tenant: data.tenant,
          workspace: data.workspace,
          tokens: data.tokens,
        });
        
        toast({
          title: 'Welcome to the team!',
          description: 'Your account has been created and you\'ve been added to the workspace.',
        });
        
        // Redirect directly to dashboard
        router.push('/dashboard');
      } else {
        // Regular registration: No tokens, requires email verification
        if (typeof window !== 'undefined') {
          // Store registration data (without tokens) for email verification flow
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
        
        // Redirect to check-email page
        router.push(`/check-email?email=${encodeURIComponent(data.user.email)}`);
      }
    },
    onError: (error: any) => {
      const errorData = error.response?.data || error;
      
      // If user exists and has invite token, redirect to login immediately
      if (errorData?.action === 'LOGIN' && errorData?.inviteToken) {
        toast({
          title: 'Account already exists',
          description: errorData.hint || 'Please log in to accept the invitation',
          variant: 'default',
        });
        // Redirect to login with invite token immediately
        router.replace(`/login?invite=${encodeURIComponent(errorData.inviteToken)}`);
        return;
      }
      
      // Handle other conflict errors (email/phone already exists)
      if (error.response?.status === 409) {
        const message = errorData?.message || 'An account with this email or phone already exists';
        toast({
          title: 'Account already exists',
          description: 'Please log in instead',
          variant: 'default',
        });
        // Redirect to login page when account already exists
        setTimeout(() => {
          router.replace('/login');
        }, 1500);
        return;
      }
      
      toast({
        title: 'Registration failed',
        description: errorData?.message || error.message || 'Could not create account',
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
    login: (data: LoginDto, inviteToken?: string) => {
      loginMutation.mutate({ data, inviteToken });
    },
    register: (data: RegisterDto, inviteToken?: string) => {
      registerMutation.mutate(
        { data, inviteToken },
        {
          onSuccess: (result) => {
            // Handle success with inviteToken context
            if (result.isInvited) {
              toast({
                title: 'Welcome to the team!',
                description: 'Your account has been created and you\'ve been added to the workspace.',
              });
              // Auto-login for invited users
              setAuth({
                user: result.user,
                tenant: result.tenant,
                workspace: result.workspace,
                tokens: result.tokens,
              });
              router.push('/dashboard');
            } else {
              // Original flow for regular registration
              if (typeof window !== 'undefined') {
                localStorage.setItem('accessToken', result.tokens.accessToken);
                localStorage.setItem('refreshToken', result.tokens.refreshToken);
                localStorage.setItem('pendingAuth', JSON.stringify({
                  user: result.user,
                  tenant: result.tenant,
                  workspace: result.workspace,
                }));
              }
              
              toast({
                title: 'Account created!',
                description: 'Please check your email to verify your account.',
              });
              
              router.push(`/check-email?email=${encodeURIComponent(result.user.email)}`);
            }
          },
        }
      );
    },
    logout,
    isLoading: loginMutation.isPending || registerMutation.isPending,
  };
}

