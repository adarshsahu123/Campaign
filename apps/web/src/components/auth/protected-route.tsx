'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, hasHydrated } = useAuthStore();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    // Wait for Zustand to hydrate from localStorage
    if (hasHydrated) {
      setIsChecking(false);
      // Also check localStorage directly as fallback
      if (!isAuthenticated && typeof window !== 'undefined') {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          router.push('/login');
        }
      }
    } else {
      // If not hydrated yet, check if we have a token in localStorage
      // This helps with immediate login scenarios
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem('accessToken');
        const storedAuth = localStorage.getItem('viziqo-auth');
        if (token || storedAuth) {
          // We have auth data, just wait a bit for hydration
          // Don't block indefinitely
          const timeout = setTimeout(() => {
            setIsChecking(false);
          }, 100);
          return () => clearTimeout(timeout);
        } else {
          // No auth data at all, can proceed to check
          setIsChecking(false);
        }
      }
    }
  }, [hasHydrated, isAuthenticated, router]);

  // Show loading while checking auth state
  if (isChecking || !hasHydrated) {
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
    return null;
  }

  return <>{children}</>;
}

