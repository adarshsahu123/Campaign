'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, hasHydrated } = useAuthStore();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    // Wait for Zustand to hydrate
    if (hasHydrated) {
      setIsChecking(false);
      // Check both store and localStorage
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      if (isAuthenticated || token) {
        router.push('/dashboard');
      } else {
        router.push('/login');
      }
    }
  }, [hasHydrated, isAuthenticated, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-primary to-purple-600 animate-pulse" />
        <p className="text-muted-foreground">Loading VIZIQO...</p>
      </div>
    </div>
  );
}

