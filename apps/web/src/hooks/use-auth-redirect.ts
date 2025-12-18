import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

interface AuthRedirectOptions {
  /** Redirect to this path if authenticated (default: '/dashboard') */
  authenticatedPath?: string;
  /** Redirect to this path if not authenticated (default: '/login') */
  unauthenticatedPath?: string;
  /** Check type: 'authenticated' | 'unauthenticated' | 'both' */
  checkType: 'authenticated' | 'unauthenticated' | 'both';
}

interface AuthRedirectResult {
  /** Whether the auth check is still in progress */
  isChecking: boolean;
  /** Whether the user is authenticated */
  isAuthenticated: boolean;
  /** Whether the store has hydrated from localStorage */
  hasHydrated: boolean;
}

/**
 * Centralized auth checking and redirection hook
 * Consolidates duplicate logic from page.tsx and protected-route.tsx
 * 
 * @example
 * // Redirect authenticated users to dashboard
 * function LoginPage() {
 *   const { isChecking } = useAuthRedirect({ 
 *     checkType: 'authenticated',
 *     authenticatedPath: '/dashboard'
 *   });
 *   if (isChecking) return <LoadingSpinner />;
 *   return <LoginForm />;
 * }
 * 
 * @example
 * // Protect route - redirect unauthenticated users to login
 * function DashboardPage() {
 *   const { isChecking } = useAuthRedirect({ 
 *     checkType: 'unauthenticated',
 *     unauthenticatedPath: '/login'
 *   });
 *   if (isChecking) return <LoadingSpinner />;
 *   return <Dashboard />;
 * }
 * 
 * @example
 * // Check and redirect based on auth state (home page)
 * function HomePage() {
 *   const { isChecking } = useAuthRedirect({ 
 *     checkType: 'both',
 *     authenticatedPath: '/dashboard',
 *     unauthenticatedPath: '/login'
 *   });
 *   if (isChecking) return <LoadingSpinner />;
 *   return null; // Will redirect
 * }
 */
export function useAuthRedirect(options: AuthRedirectOptions): AuthRedirectResult {
  const {
    authenticatedPath = '/dashboard',
    unauthenticatedPath = '/login',
    checkType,
  } = options;

  const router = useRouter();
  const { isAuthenticated, hasHydrated } = useAuthStore();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    // Wait for Zustand to hydrate from localStorage
    if (!hasHydrated) {
      // If not hydrated yet, check if we have auth data in localStorage
      // This helps with immediate login scenarios
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem('accessToken');
        const storedAuth = localStorage.getItem('viziqo-auth');
        
        if (token || storedAuth) {
          // We have auth data, just wait a bit for hydration
          const timeout = setTimeout(() => {
            setIsChecking(false);
          }, 100);
          return () => clearTimeout(timeout);
        } else {
          // No auth data at all, can proceed immediately
          setIsChecking(false);
        }
      }
      return;
    }

    // Store has hydrated, now check authentication
    setIsChecking(false);

    // Also check localStorage directly as fallback
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    const hasToken = isAuthenticated || !!token;

    // Redirect based on check type
    if (checkType === 'authenticated' && hasToken) {
      // User is authenticated, redirect to authenticated path
      router.push(authenticatedPath);
    } else if (checkType === 'unauthenticated' && !hasToken) {
      // User is NOT authenticated, redirect to unauthenticated path
      router.push(unauthenticatedPath);
    } else if (checkType === 'both') {
      // Redirect based on auth state
      if (hasToken) {
        router.push(authenticatedPath);
      } else {
        router.push(unauthenticatedPath);
      }
    }
  }, [
    hasHydrated,
    isAuthenticated,
    router,
    authenticatedPath,
    unauthenticatedPath,
    checkType,
  ]);

  return {
    isChecking,
    isAuthenticated,
    hasHydrated,
  };
}

