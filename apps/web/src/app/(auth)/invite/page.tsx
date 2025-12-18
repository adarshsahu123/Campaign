'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

function InviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, hasHydrated } = useAuthStore();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const tokenParam = searchParams.get('token');
    setToken(tokenParam);
  }, [searchParams]);

  // Validate invitation and check user state
  const { data: invitationData, isLoading } = useQuery({
    queryKey: ['validate-invitation', token],
    queryFn: async () => {
      if (!token) return null;
      const response = await api.get<{
        valid: boolean;
        email: string;
        workspace: { id: string; name: string };
        userExists: boolean;
        role: string;
      }>(`/workspaces/invitations/validate?token=${encodeURIComponent(token)}`);
      return response;
    },
    enabled: !!token && hasHydrated,
    retry: false,
  });

  // Smart routing based on user state
  useEffect(() => {
    if (!hasHydrated || isLoading || !invitationData) return;

    const { userExists, valid } = invitationData;

    if (!valid) {
      // Invalid token - redirect to login
      router.replace('/login?error=invalid_invitation');
      return;
    }

    if (isAuthenticated) {
      // User is logged in - redirect to accept invitation page
      router.replace(`/accept-invitation?invite=${encodeURIComponent(token!)}`);
      return;
    }

    if (userExists) {
      // User exists but not logged in - redirect to login with invite token
      router.replace(`/login?invite=${encodeURIComponent(token!)}`);
      return;
    }

    // User doesn't exist - redirect to registration with invite token
    router.replace(`/register?invite=${encodeURIComponent(token!)}`);
  }, [invitationData, isAuthenticated, hasHydrated, isLoading, token, router]);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="text-center space-y-4">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
        <p className="text-sm text-muted-foreground">Processing invitation...</p>
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    }>
      <InviteContent />
    </Suspense>
  );
}






