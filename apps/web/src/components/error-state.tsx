'use client';

import React from 'react';
import { AlertCircle, RefreshCw, Home, WifiOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { handleError, getErrorContext, getErrorMessage } from '@/lib/error-handler';

interface ErrorStateProps {
  error: unknown;
  title?: string;
  description?: string;
  onRetry?: () => void;
  onGoHome?: () => void;
  showDetails?: boolean;
}

export function ErrorState({
  error,
  title,
  description,
  onRetry,
  onGoHome,
  showDetails = false,
}: ErrorStateProps) {
  const errorMessage = getErrorMessage(error);
  const context = getErrorContext(error);
  const displayTitle = title || 'Something went wrong';
  const displayDescription = description || errorMessage;

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
    } else {
      window.location.href = '/dashboard';
    }
  };

  return (
    <div className="flex items-center justify-center p-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-3">
            {error instanceof Error && error.message.includes('Failed to fetch') ? (
              <WifiOff className="w-6 h-6 text-destructive" />
            ) : (
              <AlertCircle className="w-6 h-6 text-destructive" />
            )}
            <CardTitle>{displayTitle}</CardTitle>
          </div>
          <CardDescription>{displayDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {showDetails && error instanceof Error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Technical Details</AlertTitle>
              <AlertDescription className="text-xs font-mono">
                {error.message}
              </AlertDescription>
            </Alert>
          )}

          {context.action === 'wait' && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Rate Limited</AlertTitle>
              <AlertDescription>
                You've made too many requests. Please wait a moment before trying again.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex gap-2">
          {context.retryable && (
            <Button onClick={handleRetry} variant="default">
              <RefreshCw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
          )}
          <Button onClick={handleGoHome} variant="outline">
            <Home className="w-4 h-4 mr-2" />
            Go to Dashboard
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
