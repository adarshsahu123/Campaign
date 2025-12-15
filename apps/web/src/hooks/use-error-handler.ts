'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { handleError, handleApiError, withRetry, getErrorContext } from '@/lib/error-handler';
import { useToast } from '@/hooks/use-toast';

/**
 * Hook for consistent error handling across components
 */
export function useErrorHandler() {
  const { toast } = useToast();
  const router = useRouter();

  const handleErrorWithToast = useCallback(
    (error: unknown, options?: {
      title?: string;
      showToast?: boolean;
      onRetry?: () => void;
      onGoHome?: () => void;
    }) => {
      const result = handleError(error, {
        ...options,
        onRetry: options?.onRetry,
      });

      // Handle specific actions
      const context = getErrorContext(error);
      if (context.redirectTo && !options?.onGoHome) {
        setTimeout(() => {
          router.push(context.redirectTo!);
        }, 2000);
      }

      return result;
    },
    [toast, router]
  );

  const handleApiErrorWithToast = useCallback(
    (error: unknown, defaultMessage?: string) => {
      const message = handleApiError(error, defaultMessage);
      toast({
        title: 'Error',
        description: message,
        variant: 'destructive',
      });
      return message;
    },
    [toast]
  );

  const retryableFetch = useCallback(
    <T extends (...args: any[]) => Promise<any>>(
      fn: T,
      options?: {
        maxRetries?: number;
        retryDelay?: number;
        onRetry?: (attempt: number) => void;
      }
    ) => {
      return withRetry(fn, {
        ...options,
        onRetry: (attempt) => {
          options?.onRetry?.(attempt);
          if (attempt > 1) {
            toast({
              title: 'Retrying...',
              description: `Attempt ${attempt} of ${(options?.maxRetries || 3) + 1}`,
            });
          }
        },
      });
    },
    [toast]
  );

  return {
    handleError: handleErrorWithToast,
    handleApiError: handleApiErrorWithToast,
    retryableFetch,
  };
}
