'use client';

import { useAuthRedirect } from '@/hooks/use-auth-redirect';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isChecking, isAuthenticated } = useAuthRedirect({
    checkType: 'unauthenticated',
    unauthenticatedPath: '/login',
  });

  // Show loading while checking auth state
  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-primary to-purple-600 animate-pulse" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  return <>{children}</>;
}

