'use client';

import { useAuthRedirect } from '@/hooks/use-auth-redirect';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function Home() {
  const { isChecking } = useAuthRedirect({
    checkType: 'both',
    authenticatedPath: '/dashboard',
    unauthenticatedPath: '/login',
  });

  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-primary to-purple-600 animate-pulse" />
          <p className="text-muted-foreground">Loading VIZIQO...</p>
        </div>
      </div>
    );
  }

  return null; // Will redirect
}

