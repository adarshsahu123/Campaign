'use client';

import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { refreshAccessToken, isTokenExpiringSoon, getTimeUntilExpiry } from '@/lib/refresh-token';

/**
 * Hook to automatically refresh access token before it expires
 * Runs in the background and refreshes token when it's about to expire
 */
export function useTokenRefresh() {
  const { accessToken, isAuthenticated } = useAuthStore();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      // Clear any existing timers
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    // Function to check and refresh token
    const checkAndRefresh = async () => {
      if (isTokenExpiringSoon()) {
        console.log('[Token Refresh] Token expiring soon, refreshing...');
        await refreshAccessToken();
      }
    };

    // Check immediately
    checkAndRefresh();

    // Calculate time until token expires (minus 1 minute buffer)
    const timeUntilExpiry = getTimeUntilExpiry();
    const refreshTime = Math.max(0, timeUntilExpiry - 60 * 1000); // Refresh 1 minute before expiry

    // Set a timeout to refresh just before expiration
    if (refreshTime > 0) {
      timeoutRef.current = setTimeout(() => {
        console.log('[Token Refresh] Scheduled refresh triggered');
        refreshAccessToken();
      }, refreshTime);
    }

    // Also check every 5 minutes as a backup
    intervalRef.current = setInterval(() => {
      checkAndRefresh();
    }, 5 * 60 * 1000); // 5 minutes

    // Cleanup
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [isAuthenticated, accessToken]);
}

