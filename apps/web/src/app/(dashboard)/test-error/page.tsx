'use client';

/**
 * Error Handling Test Page
 * 
 * Use this page to test various error scenarios
 * Remove this file before production deployment
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ErrorRecovery } from '@/components/error-recovery';
import { LoadingErrorState } from '@/components/loading-error-state';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { handleError, withRetry } from '@/lib/error-handler';
import { withGracefulDegradation } from '@/lib/graceful-degradation';
import { api } from '@/lib/api-client';
import { errorLogger } from '@/lib/error-logger';
import { errorTracking } from '@/lib/error-tracking';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, WifiOff, Wifi, RefreshCw, Bug, Zap, CheckCircle2 } from 'lucide-react';

export default function TestErrorPage() {
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [testResult, setTestResult] = useState<string>('');
  const [sentryStatus, setSentryStatus] = useState<string>('');
  const { isOnline, isSlowConnection, effectiveType } = useNetworkStatus();

  // Test 1: Component Error (Error Boundary)
  const triggerComponentError = () => {
    throw new Error('Test component error - Error Boundary should catch this!');
  };

  // Test 2: API Error
  const testApiError = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await api.get('/test/nonexistent-endpoint');
    } catch (err) {
      setError(err as Error);
      handleError(err, {
        title: 'API Error Test',
        onRetry: () => testApiError(),
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Test 3: Network Error
  const testNetworkError = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Use wrong URL to simulate network error
      await fetch('http://localhost:9999/api/v1/test');
    } catch (err) {
      setError(err as Error);
      handleError(err, {
        title: 'Network Error Test',
        onRetry: () => testNetworkError(),
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Test 4: Retry Logic
  const testRetry = async () => {
    let attempts = 0;
    const fetchWithRetry = withRetry(
      async () => {
        attempts++;
        setTestResult(`Attempt ${attempts}...`);
        if (attempts < 3) {
          throw new Error(`Simulated failure (attempt ${attempts})`);
        }
        setTestResult('Success after retries!');
        return { success: true };
      },
      {
        maxRetries: 3,
        retryDelay: 1000,
        exponentialBackoff: true,
        onRetry: (attempt) => {
          setTestResult(`Retrying... (attempt ${attempt})`);
        },
      }
    );

    try {
      await fetchWithRetry();
    } catch (err) {
      setTestResult(`Failed after all retries: ${err instanceof Error ? err.message : 'Unknown error'}`);
      handleError(err);
    }
  };

  // Test 5: Graceful Degradation
  const testDegradation = async () => {
    setIsLoading(true);
    setTestResult('Testing graceful degradation...');
    
    const result = await withGracefulDegradation(
      async () => {
        // This will fail if API is down
        return await api.get('/analytics/workspace');
      },
      {
        feature: 'analytics',
        fallback: () => {
          setTestResult('Feature degraded - using fallback data');
          return { basic: true, message: 'Using basic stats as fallback' };
        },
        silent: false,
      }
    );

    setTestResult(`Result: ${JSON.stringify(result, null, 2)}`);
    setIsLoading(false);
  };

  // Test 6: Error Logger
  const testErrorLogger = () => {
    errorLogger.log({
      level: 'error',
      message: 'Test error log',
      error: {
        name: 'TestError',
        message: 'This is a test error',
      },
      context: {
        component: 'TestErrorPage',
        action: 'test',
      },
    });

    const logs = errorLogger.getRecentLogs(5);
    setTestResult(`Logged error. Recent logs: ${JSON.stringify(logs, null, 2)}`);
  };

  // Test 7: 401 Error (Session Expired)
  const test401Error = async () => {
    // Temporarily remove token
    const originalToken = localStorage.getItem('accessToken');
    localStorage.removeItem('accessToken');
    
    try {
      await api.get('/campaigns');
    } catch (err) {
      setError(err as Error);
      // Restore token
      if (originalToken) {
        localStorage.setItem('accessToken', originalToken);
      }
    }
  };

  // Test 8: 404 Error
  const test404Error = async () => {
    setIsLoading(true);
    try {
      await api.get('/campaigns/non-existent-id-12345');
    } catch (err) {
      setError(err as Error);
      handleError(err, {
        title: 'Not Found',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Test 9: Sentry Connection Test
  const testSentryConnection = async () => {
    setSentryStatus('Testing Sentry connection...');
    try {
      // Check if DSN is set
      if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        setSentryStatus('❌ NEXT_PUBLIC_SENTRY_DSN not found in environment variables');
        return;
      }

      const isConnected = await errorTracking.testConnection();
      if (isConnected) {
        const testId = `test-${Date.now()}`;
        setSentryStatus(`✅ Sentry connected! Test message sent (ID: ${testId}). Check your Sentry dashboard in a few seconds.`);
        
        // Also log to console for debugging
        console.log('[TestErrorPage] Sentry test connection successful', {
          dsn: process.env.NEXT_PUBLIC_SENTRY_DSN.substring(0, 30) + '...',
          testId,
        });
      } else {
        setSentryStatus('❌ Sentry not connected. Check browser console for details.');
      }
    } catch (error) {
      setSentryStatus(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      console.error('[TestErrorPage] Sentry connection test failed:', error);
    }
  };

  // Test 10: Send Test Error to Sentry
  const testSentryError = async () => {
    setSentryStatus('Sending test error to Sentry...');
    try {
      const testId = `error-test-${Date.now()}`;
      const testError = new Error(`Test error for Sentry - ${testId}`);
      await errorTracking.captureException(testError, {
        level: 'error',
        tags: {
          source: 'test-page',
          test: 'true',
          testId,
        },
        extra: {
          testPage: true,
          testId,
          timestamp: new Date().toISOString(),
          environment: process.env.NODE_ENV,
        },
      });
      setSentryStatus(`✅ Test error sent to Sentry! (ID: ${testId}) Check your Sentry dashboard.`);
    } catch (error) {
      setSentryStatus(`❌ Failed to send error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle>Error Handling Test Page</CardTitle>
          <CardDescription>
            Test various error scenarios and recovery mechanisms
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Network Status */}
          <Alert className="mb-6">
            <Wifi className="h-4 w-4" />
            <AlertTitle>Network Status</AlertTitle>
            <AlertDescription>
              <div className="space-y-1">
                <div>Status: {isOnline ? 'Online' : 'Offline'}</div>
                {isSlowConnection && <div>Connection: Slow ({effectiveType})</div>}
              </div>
            </AlertDescription>
          </Alert>

          {/* Sentry Status */}
          {process.env.NEXT_PUBLIC_SENTRY_DSN && (
            <Alert className="mb-6">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Sentry Configuration</AlertTitle>
              <AlertDescription>
                <div className="space-y-2">
                  <div className="text-sm">DSN: {process.env.NEXT_PUBLIC_SENTRY_DSN.substring(0, 30)}...</div>
                  {sentryStatus && <div className="font-mono text-sm">{sentryStatus}</div>}
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" onClick={testSentryConnection}>
                      Test Connection
                    </Button>
                    <Button size="sm" variant="outline" onClick={testSentryError}>
                      Send Test Error
                    </Button>
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}

          <Tabs defaultValue="errors">
            <TabsList>
              <TabsTrigger value="errors">Error Tests</TabsTrigger>
              <TabsTrigger value="recovery">Recovery Tests</TabsTrigger>
              <TabsTrigger value="logging">Logging Tests</TabsTrigger>
            </TabsList>

            <TabsContent value="errors" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>1. Component Error (Error Boundary)</CardTitle>
                  <CardDescription>
                    This will trigger an error that the Error Boundary should catch
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={triggerComponentError} variant="destructive">
                    <Bug className="w-4 h-4 mr-2" />
                    Trigger Component Error
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>2. API Error</CardTitle>
                  <CardDescription>
                    Test API error handling with toast notification
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={testApiError} disabled={isLoading}>
                    <Zap className="w-4 h-4 mr-2" />
                    Test API Error
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>3. Network Error</CardTitle>
                  <CardDescription>
                    Test network error handling (requires offline or wrong URL)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={testNetworkError} disabled={isLoading || !isOnline}>
                    <WifiOff className="w-4 h-4 mr-2" />
                    Test Network Error
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>4. 401 Error (Session Expired)</CardTitle>
                  <CardDescription>
                    Test session expiration handling
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={test401Error}>
                    Test 401 Error
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>5. 404 Error (Not Found)</CardTitle>
                  <CardDescription>
                    Test not found error handling
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button onClick={test404Error} disabled={isLoading}>
                    Test 404 Error
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="recovery" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>6. Auto-Retry with Exponential Backoff</CardTitle>
                  <CardDescription>
                    Test retry logic with exponential backoff
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={testRetry}>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Test Retry Logic
                  </Button>
                  {testResult && (
                    <Alert>
                      <AlertDescription className="font-mono text-sm">
                        {testResult}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>7. Graceful Degradation</CardTitle>
                  <CardDescription>
                    Test feature degradation with fallback
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={testDegradation} disabled={isLoading}>
                    Test Graceful Degradation
                  </Button>
                  {testResult && (
                    <Alert>
                      <AlertDescription className="font-mono text-sm whitespace-pre-wrap">
                        {testResult}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {error && (
                <Card>
                  <CardHeader>
                    <CardTitle>Error Recovery Component</CardTitle>
                    <CardDescription>
                      Enhanced error recovery with suggestions
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ErrorRecovery
                      error={error}
                      title="Test Error"
                      onRetry={() => {
                        setError(null);
                        setTestResult('');
                      }}
                      recoveryActions={[
                        { label: 'Clear Error', action: () => setError(null) },
                        { label: 'Clear Result', action: () => setTestResult('') },
                      ]}
                      showDetails={true}
                    />
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="logging" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>8. Error Logger</CardTitle>
                  <CardDescription>
                    Test structured error logging
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={testErrorLogger}>
                    Test Error Logger
                  </Button>
                  {testResult && (
                    <Alert>
                      <AlertDescription className="font-mono text-xs whitespace-pre-wrap">
                        {testResult}
                      </AlertDescription>
                    </Alert>
                  )}
                  <div className="text-sm text-muted-foreground">
                    Check browser console for structured logs
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Loading Error State</CardTitle>
                  <CardDescription>
                    Test loading and error state component
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <LoadingErrorState
                    isLoading={isLoading}
                    error={error}
                    useEnhancedRecovery={true}
                    recoveryActions={[
                      { label: 'Retry', action: () => testApiError() },
                      { label: 'Clear', action: () => { setError(null); setIsLoading(false); } },
                    ]}
                  >
                    <div>Content loaded successfully!</div>
                  </LoadingErrorState>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

