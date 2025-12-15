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
import { refreshAccessToken } from './refresh-token';

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit & { params?: Record<string, string> },
  retryCount = 0
): Promise<T> {
  let url = `${API_URL}/api/v1${endpoint}`;
  
  // Add query parameters if provided
  if (options?.params) {
    const searchParams = new URLSearchParams();
    Object.entries(options.params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, value);
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }
  
  // Get token using reliable utility function
  const token = getAccessToken();

  // Debug logging in development
  if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
    console.log('[API Client] Request:', {
      url,
      hasToken: !!token,
      tokenPreview: token ? token.substring(0, 20) + '...' : 'none',
      method: options?.method || 'GET',
      retryCount,
    });
  }

  // Build headers - ensure Authorization is always set if token exists
  const headers: Record<string, string> = {};
  
  // Don't set Content-Type for FormData - browser will set it with boundary automatically
  const isFormData = options?.body instanceof FormData;
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  
  // Merge any custom headers (but don't override Content-Type for FormData)
  if (options?.headers) {
    Object.entries(options.headers as Record<string, string>).forEach(([key, value]) => {
      if (!isFormData || key.toLowerCase() !== 'content-type') {
        headers[key] = value;
      }
    });
  }

  // Always add Authorization header if token exists
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Remove params from options before passing to fetch
  const { params, ...fetchOptions } = options || {};
  
  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    
    // Extract error message (could be nested in different response formats)
    const errorMessage = error?.message || error?.error || error?.errorMessage || response.statusText;
    
    // Handle 401 specifically - but only for authenticated endpoints
    if (response.status === 401) {
      // Check if this is an email verification error
      if (typeof window !== 'undefined' && 
          errorMessage && 
          errorMessage.toLowerCase().includes('verify your email')) {
        // Don't redirect if already on verification pages
        const isOnVerificationPage = window.location.pathname.includes('/verify-email') ||
                                     window.location.pathname.includes('/check-email');
        
        if (!isOnVerificationPage) {
          console.warn('[API Client] Email not verified, redirecting to check-email page...');
          
          // Try to get email from auth store in localStorage
          let emailParam = '';
          try {
            const authState = localStorage.getItem('viziqo-auth');
            if (authState) {
              const parsed = JSON.parse(authState);
              const userEmail = parsed?.state?.user?.email;
              if (userEmail) {
                emailParam = `&email=${encodeURIComponent(userEmail)}`;
              }
            }
          } catch (e) {
            // Ignore parse errors
          }
          
          window.location.href = `/check-email?reason=email_not_verified${emailParam}`;
        }
        
        throw new ApiError(
          errorMessage || 'Please verify your email address before accessing the dashboard',
          response.status,
          error
        );
      }
      
      // Don't treat login/register/refresh failures as "session expired"
      const isAuthEndpoint = endpoint.includes('/auth/login') || 
                             endpoint.includes('/auth/register') ||
                             endpoint.includes('/auth/refresh') ||
                             endpoint.includes('/unsubscribe/');
      
      if (!isAuthEndpoint && typeof window !== 'undefined' && retryCount === 0) {
        // This is an authenticated endpoint - try to refresh token first
        console.log('[API Client] Access token expired, attempting refresh...');
        
        const refreshResult = await refreshAccessToken();
        
        if (refreshResult) {
          // Token refreshed successfully, retry the original request
          console.log('[API Client] Token refreshed, retrying request...');
          return fetchApi<T>(endpoint, options, retryCount + 1);
        } else {
          // Refresh failed - session expired
          console.warn('[API Client] Token refresh failed, logging out...');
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
      }
      
      // For auth endpoints (login/register/refresh) or if retry already attempted, just throw the error
      throw new ApiError(
        errorMessage || 'Authentication failed',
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
  
  post: <T>(endpoint: string, data?: unknown, options?: RequestInit & { params?: Record<string, string> }) =>
    fetchApi<T>(endpoint, {
      method: 'POST',
      body: data instanceof FormData ? data : (data ? JSON.stringify(data) : undefined),
      ...options,
    }),
  
  put: <T>(endpoint: string, data?: unknown, options?: RequestInit & { params?: Record<string, string> }) =>
    fetchApi<T>(endpoint, {
      method: 'PUT',
      body: data instanceof FormData ? data : (data ? JSON.stringify(data) : undefined),
      ...options,
    }),
  
  patch: <T>(endpoint: string, data?: unknown, options?: RequestInit & { params?: Record<string, string> }) =>
    fetchApi<T>(endpoint, {
      method: 'PATCH',
      body: data instanceof FormData ? data : (data ? JSON.stringify(data) : undefined),
      ...options,
    }),
  
  delete: <T>(endpoint: string) =>
    fetchApi<T>(endpoint, { method: 'DELETE' }),
};
