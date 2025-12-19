/**
 * Centralized Error Handler
 * 
 * Provides user-friendly error messages and recovery options
 */

import { ApiError } from './api-client';
import { toast } from '@/hooks/use-toast';
import { errorTracking } from './error-tracking';
import { errorLogger } from './error-logger';

export interface ErrorContext {
  action?: string;
  retryable?: boolean;
  showRetry?: boolean;
  redirectTo?: string;
  logError?: boolean;
}

/**
 * Get user-friendly error message from various error types with context-aware suggestions
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const status = error.status;
    const data = error.data as any;

    // Use API-provided message if available
    if (data?.message) {
      return data.message;
    }

    // Status-specific messages with helpful suggestions
    switch (status) {
      case 400:
        return data?.hint || 'Invalid request. Please check your input and try again.';
      case 401:
        return 'Your session has expired. Please log in again.';
      case 403:
        return 'You don\'t have permission to perform this action. Contact your administrator if you believe this is an error.';
      case 404:
        return 'The requested resource was not found. It may have been deleted or moved.';
      case 409:
        return 'This action conflicts with existing data. Please refresh the page and try again.';
      case 422:
        return data?.hint || 'Validation failed. Please check your input and try again.';
      case 429:
        return 'Too many requests. Please wait a moment before trying again.';
      case 500:
        return 'Server error. Our team has been notified. Please try again in a few moments.';
      case 502:
      case 503:
      case 504:
        return 'Service temporarily unavailable. Please try again in a moment.';
      default:
        return error.message || 'An error occurred while processing your request';
    }
  }

  if (error instanceof Error) {
    // Network errors
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      return 'Unable to connect to the server. Please check your internet connection and try again.';
    }

    if (error.message.includes('timeout')) {
      return 'The request took too long. This might be due to a slow connection. Please try again.';
    }

    if (error.message.includes('AbortError') || error.message.includes('aborted')) {
      return 'Request was cancelled. Please try again if needed.';
    }

    // Generic error
    return error.message || 'An unexpected error occurred';
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'An unknown error occurred. Please try again.';
}

/**
 * Get error context for recovery actions
 */
export function getErrorContext(error: unknown): ErrorContext {
  if (error instanceof ApiError) {
    const status = error.status;
    const data = error.data as any;

    // 401 - Unauthorized
    if (status === 401) {
      return {
        action: 'login',
        redirectTo: '/login?reason=session_expired',
        retryable: false,
      };
    }

    // 403 - Forbidden
    if (status === 403) {
      return {
        action: 'contact_support',
        retryable: false,
      };
    }

    // 404 - Not Found
    if (status === 404) {
      return {
        action: 'go_back',
        retryable: false,
      };
    }

    // 429 - Rate Limited
    if (status === 429) {
      return {
        action: 'wait',
        retryable: true,
        showRetry: true,
      };
    }

    // 500 - Server Error
    if (status >= 500) {
      return {
        action: 'retry',
        retryable: true,
        showRetry: true,
        logError: true,
      };
    }

    // Check for action hint in error data
    if (data?.action) {
      return {
        action: data.action,
        retryable: data.action === 'RETRY',
        showRetry: data.action === 'RETRY',
      };
    }
  }

  // Network errors are retryable
  if (error instanceof Error) {
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      return {
        action: 'retry',
        retryable: true,
        showRetry: true,
      };
    }
  }

  return {
    action: 'retry',
    retryable: true,
    showRetry: true,
  };
}

/**
 * Handle error with user-friendly toast notification
 */
export function handleError(
  error: unknown,
  options?: {
    title?: string;
    showToast?: boolean;
    logError?: boolean;
    onRetry?: () => void;
  }
) {
  const message = getErrorMessage(error);
  const context = getErrorContext(error);
  const {
    title = 'Error',
    showToast = true,
    logError = context.logError ?? true,
    onRetry,
  } = options || {};

  // Log error in development or if explicitly requested
  if (logError) {
    // Structured logging
    errorLogger.log({
      level: 'error',
      message: title || 'Error occurred',
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : undefined,
      context: {
        action: context.action,
        url: typeof window !== 'undefined' ? window.location.href : undefined,
      },
      metadata: {
        userMessage: message,
        retryable: context.retryable,
      },
    });

    // Track error in production (Sentry)
    if (process.env.NODE_ENV === 'production' && error instanceof Error) {
      errorTracking.captureException(error, {
        level: 'error',
        tags: {
          action: context.action || 'unknown',
          retryable: String(context.retryable || false),
        },
        extra: {
          message,
          context,
          title,
        },
      });
    }
  }

  // Show toast notification
  if (showToast) {
    toast({
      title,
      description: message,
      variant: 'destructive',
      action: context.showRetry && onRetry ? (
        {
          altText: 'Retry',
          onClick: onRetry,
        } as any
      ) : undefined,
    });
  }

  // Handle redirects
  if (context.redirectTo && typeof window !== 'undefined') {
    setTimeout(() => {
      window.location.href = context.redirectTo!;
    }, 2000);
  }

  return {
    message,
    context,
    retryable: context.retryable,
  };
}

/**
 * Create a retry wrapper for async functions with exponential backoff
 */
export function withRetry<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  options?: {
    maxRetries?: number;
    retryDelay?: number;
    exponentialBackoff?: boolean;
    onRetry?: (attempt: number) => void;
    shouldRetry?: (error: unknown, attempt: number) => boolean;
  }
): T {
  const { 
    maxRetries = 3, 
    retryDelay = 1000, 
    exponentialBackoff = true,
    onRetry,
    shouldRetry,
  } = options || {};

  return (async (...args: Parameters<T>) => {
    let lastError: unknown;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn(...args);
      } catch (error) {
        lastError = error;
        const context = getErrorContext(error);
        
        // Check if we should retry
        const canRetry = shouldRetry 
          ? shouldRetry(error, attempt)
          : context.retryable !== false;
        
        // Don't retry if error is not retryable or max retries reached
        if (!canRetry || attempt === maxRetries) {
          throw error;
        }

        // Call retry callback
        onRetry?.(attempt + 1);

        // Calculate delay with exponential backoff
        const delay = exponentialBackoff
          ? retryDelay * Math.pow(2, attempt)
          : retryDelay * (attempt + 1);

        // Add jitter to prevent thundering herd
        const jitter = Math.random() * 0.3 * delay;
        const finalDelay = delay + jitter;

        // Wait before retrying
        await new Promise(resolve => setTimeout(resolve, finalDelay));
      }
    }

    throw lastError;
  }) as T;
}

/**
 * Handle API errors with specific messages based on status codes
 */
export function handleApiError(error: unknown, defaultMessage?: string): string {
  if (error instanceof ApiError) {
    const status = error.status;
    const data = error.data as any;

    // Use message from API if available
    if (data?.message) {
      return data.message;
    }

    // Status-specific messages
    switch (status) {
      case 400:
        return data?.hint || 'Invalid request. Please check your input and try again.';
      case 401:
        return 'Your session has expired. Please log in again.';
      case 403:
        return 'You do not have permission to perform this action.';
      case 404:
        return 'The requested resource was not found.';
      case 409:
        return 'This action conflicts with existing data. Please refresh and try again.';
      case 422:
        return data?.hint || 'Validation failed. Please check your input.';
      case 429:
        return 'Too many requests. Please wait a moment and try again.';
      case 500:
        return 'Server error. Our team has been notified. Please try again later.';
      case 502:
      case 503:
      case 504:
        return 'Service temporarily unavailable. Please try again in a moment.';
      default:
        return defaultMessage || getErrorMessage(error);
    }
  }

  return defaultMessage || getErrorMessage(error);
}
