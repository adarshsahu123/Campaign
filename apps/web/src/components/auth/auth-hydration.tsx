'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/stores/auth-store';

/**
 * Component to ensure auth store is hydrated before rendering children
 * This prevents premature redirects on page load
 */
export function AuthHydration({ children }: { children: React.ReactNode }) {
  const { setHasHydrated, hasHydrated } = useAuthStore();

  useEffect(() => {
    // Mark as hydrated after mount
    if (!hasHydrated) {
      setHasHydrated(true);
    }
  }, [hasHydrated, setHasHydrated]);

  return <>{children}</>;
}

