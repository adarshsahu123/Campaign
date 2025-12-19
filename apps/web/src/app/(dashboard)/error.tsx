'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw, Home, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { errorTracking } from '@/lib/error-tracking';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    errorTracking.captureException(error, {
      level: 'error',
      tags: { page: 'dashboard-error' },
      extra: { digest: error.digest },
    });
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-[60vh] p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6 text-destructive" />
          </div>
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>
            We hit a snag loading this page. This has been reported to our team.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {process.env.NODE_ENV === 'development' && (
            <div className="bg-muted p-3 rounded-md text-xs font-mono overflow-auto max-h-40">
              <p className="font-semibold mb-1">Error:</p>
              {error.message}
              {error.stack && (
                <>
                  <p className="font-semibold mt-2 mb-1">Stack:</p>
                  <pre className="whitespace-pre-wrap">{error.stack}</pre>
                </>
              )}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2 justify-center">
          <Button onClick={reset}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
          <Button onClick={() => window.location.href = '/dashboard'} variant="outline">
            <Home className="w-4 h-4 mr-2" />
            Dashboard
          </Button>
          <Button onClick={() => window.location.href = '/help'} variant="ghost">
            <MessageCircle className="w-4 h-4 mr-2" />
            Get Help
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

