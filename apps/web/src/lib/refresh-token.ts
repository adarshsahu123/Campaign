/**
 * Token Refresh Utility
 * Handles automatic token refresh when access token expires
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

let refreshPromise: Promise<RefreshResponse | null> | null = null;

/**
 * Refresh the access token using the refresh token
 */
export async function refreshAccessToken(): Promise<RefreshResponse | null> {
  // If a refresh is already in progress, return the same promise
  if (refreshPromise) {
    return refreshPromise;
  }

  if (typeof window === 'undefined') {
    return null;
  }

  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) {
    console.warn('[Token Refresh] No refresh token available');
    return null;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: response.statusText }));
        
        // If refresh token is invalid/expired, clear everything
        if (response.status === 401) {
          console.warn('[Token Refresh] Refresh token expired or invalid');
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('viziqo-auth');
          
          // Dispatch logout event
          window.dispatchEvent(new CustomEvent('auth:logout'));
          
          return null;
        }
        
        throw new Error(error.message || 'Failed to refresh token');
      }

      const data: RefreshResponse = await response.json();
      
      // Update tokens in localStorage
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      
      // Update Zustand store via event (to avoid circular dependency)
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('auth:token-refreshed', {
          detail: data,
        }));
      }
      
      // Also update Zustand persisted state directly
      const authState = localStorage.getItem('viziqo-auth');
      if (authState) {
        try {
          const parsed = JSON.parse(authState);
          if (parsed.state) {
            parsed.state.accessToken = data.accessToken;
            parsed.state.refreshToken = data.refreshToken;
            localStorage.setItem('viziqo-auth', JSON.stringify(parsed));
          }
        } catch (error) {
          console.error('[Token Refresh] Failed to update Zustand store:', error);
        }
      }
      
      console.log('[Token Refresh] Token refreshed successfully');
      return data;
    } catch (error: any) {
      console.error('[Token Refresh] Error refreshing token:', error);
      
      // Clear tokens on error
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('viziqo-auth');
      
      // Dispatch logout event
      window.dispatchEvent(new CustomEvent('auth:logout'));
      
      return null;
    } finally {
      // Clear the promise so next refresh can proceed
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Check if token is expired or about to expire
 * Access token expires in 15 minutes, we'll refresh at 14 minutes
 */
export function isTokenExpiringSoon(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const token = localStorage.getItem('accessToken');
  if (!token) {
    return true;
  }

  try {
    // Decode JWT to check expiration (without verification)
    const payload = JSON.parse(atob(token.split('.')[1]));
    const exp = payload.exp * 1000; // Convert to milliseconds
    const now = Date.now();
    const timeUntilExpiry = exp - now;
    
    // Refresh if token expires in less than 1 minute (60 seconds)
    // This gives us a 1-minute buffer
    return timeUntilExpiry < 60 * 1000;
  } catch (error) {
    console.error('[Token Refresh] Error checking token expiration:', error);
    // If we can't parse the token, assume it's expired
    return true;
  }
}

/**
 * Get time until token expires (in milliseconds)
 */
export function getTimeUntilExpiry(): number {
  if (typeof window === 'undefined') {
    return 0;
  }

  const token = localStorage.getItem('accessToken');
  if (!token) {
    return 0;
  }

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const exp = payload.exp * 1000;
    const now = Date.now();
    return Math.max(0, exp - now);
  } catch (error) {
    return 0;
  }
}

