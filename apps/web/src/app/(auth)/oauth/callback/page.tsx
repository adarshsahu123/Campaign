'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

export const dynamic = 'force-dynamic';

function parseHashParams() {
  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(raw);
  return {
    accessToken: params.get('accessToken'),
    refreshToken: params.get('refreshToken'),
    payload: params.get('payload'),
  };
}

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();

  useEffect(() => {
    const { accessToken, refreshToken, payload } = parseHashParams();

    if (!accessToken || !refreshToken || !payload) {
      router.replace('/login?reason=oauth_failed');
      return;
    }

    try {
      const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
      setAuth({
        user: json.user,
        tenant: json.tenant,
        workspace: json.workspace,
        tokens: { accessToken, refreshToken },
      });

      // Clean the URL (remove tokens from address bar)
      window.history.replaceState(null, '', '/dashboard');
      router.replace('/dashboard');
    } catch {
      router.replace('/login?reason=oauth_failed');
    }
  }, [router, setAuth]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-sm text-muted-foreground">Signing you in…</div>
    </div>
  );
}


