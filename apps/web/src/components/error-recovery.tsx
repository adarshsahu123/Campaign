'use client';

import React, { useState } from 'react';
import { AlertCircle, RefreshCw, Home, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { getErrorContext, getErrorMessage } from '@/lib/error-handler';
import { useNetworkStatus } from '@/hooks/use-network-status';

interface ErrorRecoveryProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  onGoHome?: () => void;
  showDetails?: boolean;
  recoveryActions?: Array<{
    label: string;
    action: () => void;
    variant?: 'default' | 'outline' | 'destructive';
  }>;
}

/**
 * Enhanced error recovery component with context-aware suggestions
 */
export function ErrorRecovery({
  error,
  title,
  onRetry,
  onGoHome,
  showDetails = false,
  recoveryActions = [],
}: ErrorRecoveryProps) {
  const [isRetrying, setIsRetrying] = useState(false);
  const { isOnline } = useNetworkStatus();
  const errorMessage = getErrorMessage(error);
  const context = getErrorContext(error);
  const displayTitle = title || 'Something went wrong';

  const handleRetry = async () => {
    if (!isOnline) {
      return;
    }

    setIsRetrying(true);
    try {
      if (onRetry) {
        await onRetry();
      } else {
        window.location.reload();
      }
    } finally {
      setIsRetrying(false);
    }
  };

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
    } else {
      window.location.href = '/dashboard';
    }
  };

  // Get recovery suggestions based on error context
  const getRecoverySuggestions = () => {
    const suggestions: string[] = [];

    if (!isOnline) {
      suggestions.push('Check your internet connection');
      suggestions.push('Try refreshing the page once connected');
      return suggestions;
    }

    if (context.action === 'wait') {
      suggestions.push('Wait a few moments before trying again');
      suggestions.push('Reduce the number of requests you\'re making');
    } else if (context.action === 'login') {
      suggestions.push('Log in again to continue');
    } else if (context.action === 'contact_support') {
      suggestions.push('Contact support if you believe this is an error');
    } else if (context.retryable) {
      suggestions.push('Try again in a moment');
      suggestions.push('Refresh the page if the problem persists');
    } else {
      suggestions.push('Check if the resource still exists');
      suggestions.push('Try navigating back and trying again');
    }

    return suggestions;
  };

  const suggestions = getRecoverySuggestions();

  return (
    <div className="flex items-center justify-center p-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-destructive" />
            <CardTitle>{displayTitle}</CardTitle>
          </div>
          <CardDescription>{errorMessage}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isOnline && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>You're offline</AlertTitle>
              <AlertDescription>
                Please check your internet connection and try again.
              </AlertDescription>
            </Alert>
          )}

          {suggestions.length > 0 && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>What you can do:</AlertTitle>
              <AlertDescription>
                <ul className="list-disc list-inside space-y-1 mt-2">
                  {suggestions.map((suggestion, index) => (
                    <li key={index} className="text-sm">{suggestion}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {showDetails && error instanceof Error && (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm text-muted-foreground mb-2">
                Technical Details
              </summary>
              <pre className="text-xs bg-muted p-4 rounded-md overflow-auto max-h-64">
                {error.message}
                {error.stack && `\n\n${error.stack}`}
              </pre>
            </details>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          <div className="flex gap-2 w-full">
            {context.retryable && (
              <Button 
                onClick={handleRetry} 
                disabled={isRetrying || !isOnline}
                className="flex-1"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isRetrying ? 'animate-spin' : ''}`} />
                {isRetrying ? 'Retrying...' : 'Try Again'}
              </Button>
            )}
            <Button onClick={handleGoHome} variant="outline" className="flex-1">
              <Home className="w-4 h-4 mr-2" />
              Go to Dashboard
            </Button>
          </div>

          {recoveryActions.length > 0 && (
            <div className="flex gap-2 w-full">
              {recoveryActions.map((action, index) => (
                <Button
                  key={index}
                  onClick={action.action}
                  variant={action.variant || 'outline'}
                  className="flex-1"
                >
                  {action.label}
                </Button>
              ))}
            </div>
          )}

          {context.action === 'contact_support' && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => window.open('mailto:support@viziqo.com?subject=Error Report', '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Contact Support
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

