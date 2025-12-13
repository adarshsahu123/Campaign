'use client';

import { useTokenRefresh } from '@/hooks/use-token-refresh';

/**
 * Provider component to handle automatic token refresh
 * This runs in the background and refreshes tokens before they expire
 */
export function TokenRefreshProvider({ children }: { children: React.ReactNode }) {
  useTokenRefresh();
  return <>{children}</>;
}

