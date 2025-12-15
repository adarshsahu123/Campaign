'use client';

import React from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { ErrorState } from './error-state';

interface LoadingErrorStateProps {
  isLoading: boolean;
  error: unknown;
  children: React.ReactNode;
  title?: string;
  description?: string;
  onRetry?: () => void;
  emptyState?: React.ReactNode;
  showError?: boolean;
}

/**
 * Component that handles loading, error, and empty states
 * Provides a consistent pattern for data fetching components
 */
export function LoadingErrorState({
  isLoading,
  error,
  children,
  title,
  description,
  onRetry,
  emptyState,
  showError = true,
}: LoadingErrorStateProps) {
  // Show loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error && showError) {
    return (
      <ErrorState
        error={error}
        title={title}
        description={description}
        onRetry={onRetry}
      />
    );
  }

  // Show empty state if provided
  if (emptyState && !error) {
    return <>{emptyState}</>;
  }

  // Show content
  return <>{children}</>;
}
