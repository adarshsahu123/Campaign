/**
 * Utility to get the access token reliably
 * Tries multiple sources to ensure token is always available
 */

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    // First, try direct localStorage access (fastest)
    let token = localStorage.getItem('accessToken');
    
    if (token && token.trim() !== '') {
      return token;
    }

    // Fallback: Try to get from Zustand persisted state
    try {
      const authState = localStorage.getItem('viziqo-auth');
      if (authState) {
        const parsed = JSON.parse(authState);
        const stateToken = parsed?.state?.accessToken;
        
        if (stateToken && stateToken.trim() !== '') {
          // Sync it back to accessToken for consistency
          localStorage.setItem('accessToken', stateToken);
          return stateToken;
        }
      }
    } catch (error) {
      // Ignore JSON parse errors
    }

    return null;
  } catch (error) {
    console.error('[getAccessToken] Error:', error);
    return null;
  }
}

/**
 * Check if we have a valid token
 */
export function hasAccessToken(): boolean {
  return getAccessToken() !== null;
}

