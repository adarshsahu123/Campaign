'use client';

import { useEffect } from 'react';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { WifiOff, Wifi } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NetworkStatusProps {
  className?: string;
  showWhenOnline?: boolean;
}

/**
 * Network status indicator component
 * Shows alert when offline or on slow connection
 */
export function NetworkStatus({ className, showWhenOnline = false }: NetworkStatusProps) {
  const { isOnline, isSlowConnection } = useNetworkStatus();

  if (isOnline && !isSlowConnection && !showWhenOnline) {
    return null;
  }

  return (
    <Alert
      className={cn(
        'fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-md shadow-lg',
        className
      )}
      variant={isOnline ? 'default' : 'destructive'}
    >
      {!isOnline ? (
        <>
          <WifiOff className="h-4 w-4" />
          <AlertTitle>You're offline</AlertTitle>
          <AlertDescription>
            Please check your internet connection. Some features may not work until you're back online.
          </AlertDescription>
        </>
      ) : isSlowConnection ? (
        <>
          <Wifi className="h-4 w-4" />
          <AlertTitle>Slow connection detected</AlertTitle>
          <AlertDescription>
            Your connection seems slow. Some features may take longer to load.
          </AlertDescription>
        </>
      ) : (
        <>
          <Wifi className="h-4 w-4" />
          <AlertTitle>Back online</AlertTitle>
          <AlertDescription>
            Your connection has been restored.
          </AlertDescription>
        </>
      )}
    </Alert>
  );
}

