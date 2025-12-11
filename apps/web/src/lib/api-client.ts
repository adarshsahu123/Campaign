// ===========================================
// API Client Configuration
// ===========================================

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

import { getAccessToken } from './get-token';

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_URL}/api/v1${endpoint}`;
  
  // Get token using reliable utility function
  const token = getAccessToken();

  // Debug logging in development
  if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
    console.log('[API Client] Request:', {
      url,
      hasToken: !!token,
      tokenPreview: token ? token.substring(0, 20) + '...' : 'none',
      method: options?.method || 'GET',
    });
  }

  // Build headers - ensure Authorization is always set if token exists
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options?.headers || {}),
  };

  // Always add Authorization header if token exists
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    
    // Handle 401 specifically - but only for authenticated endpoints
    if (response.status === 401) {
      // Don't treat login/register failures as "session expired"
      const isAuthEndpoint = endpoint.includes('/auth/login') || 
                             endpoint.includes('/auth/register') ||
                             endpoint.includes('/unsubscribe/');
      
      if (!isAuthEndpoint && typeof window !== 'undefined') {
        // This is an authenticated endpoint - session expired
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('viziqo-auth');
        
        // Dispatch custom event to notify auth store
        window.dispatchEvent(new CustomEvent('auth:logout'));
        
        // Only redirect if not already on login page
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/login?reason=session_expired';
        }
        
        throw new ApiError(
          'Your session has expired. Please log in again.',
          response.status,
          error
        );
      }
      
      // For auth endpoints (login/register), just throw the error with original message
      throw new ApiError(
        error.message || 'Authentication failed',
        response.status,
        error
      );
    }
    
    throw new ApiError(
      error.message || 'An error occurred',
      response.status,
      error
    );
  }

  return response.json();
}

export const api = {
  get: <T>(endpoint: string) => fetchApi<T>(endpoint, { method: 'GET' }),
  
  post: <T>(endpoint: string, data?: unknown) =>
    fetchApi<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }),
  
  put: <T>(endpoint: string, data?: unknown) =>
    fetchApi<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    }),
  
  patch: <T>(endpoint: string, data?: unknown) =>
    fetchApi<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    }),
  
  delete: <T>(endpoint: string) =>
    fetchApi<T>(endpoint, { method: 'DELETE' }),
};
