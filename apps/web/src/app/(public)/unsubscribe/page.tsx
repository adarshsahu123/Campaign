'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, XCircle, Loader2, Mail, X } from 'lucide-react';

interface UnsubscribeState {
  loading: boolean;
  success: boolean;
  error: string | null;
  email: string | null;
}

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [state, setState] = useState<UnsubscribeState>({
    loading: true,
    success: false,
    error: null,
    email: null,
  });

  const [showPreferences, setShowPreferences] = useState(false);
  const [preferences, setPreferences] = useState({
    marketing: true,
    transactional: true,
    newsletter: true,
    promotional: true,
  });

  useEffect(() => {
    if (!token) {
      setState({
        loading: false,
        success: false,
        error: 'Invalid unsubscribe link. No token provided.',
        email: null,
      });
      return;
    }

    // Check current status instead of auto-unsubscribing
    checkStatus();
  }, [token]);

  const checkStatus = async () => {
    if (!token) return;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      // Check current subscription status
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/v1/unsubscribe/preferences?token=${token}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Invalid unsubscribe link');
      }

      // If already unsubscribed, show success state
      if (data.contact?.status === 'UNSUBSCRIBED' || !data.contact?.consentEmail) {
        setState({
          loading: false,
          success: true,
          error: null,
          email: data.contact?.email || null,
        });
      } else {
        // Not yet unsubscribed - show confirmation needed
        setState({
          loading: false,
          success: false,
          error: null,
          email: data.contact?.email || null,
        });
      }
    } catch (error: any) {
      setState({
        loading: false,
        success: false,
        error: error.message || 'Failed to load subscription status.',
        email: null,
      });
    }
  };

  const handleUnsubscribe = async () => {
    if (!token) return;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/v1/unsubscribe/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to unsubscribe');
      }

      setState({
        loading: false,
        success: true,
        error: null,
        email: data.contact?.email || null,
      });
    } catch (error: any) {
      setState({
        loading: false,
        success: false,
        error: error.message || 'Failed to unsubscribe. Please try again.',
        email: null,
      });
    }
  };

  const handleResubscribe = async () => {
    if (!token) return;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/v1/unsubscribe/resubscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          channels: ['email'],
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to resubscribe');
      }

      // Update state to show resubscribed (not unsubscribed anymore)
      setState({
        loading: false,
        success: false, // No longer showing "unsubscribed" state
        error: null,
        email: data.contact?.email || state.email,
      });

      // Show success message
      alert('Successfully resubscribed! You will now receive emails from us.');
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to resubscribe. Please try again.',
      }));
    }
  };

  const loadPreferences = async () => {
    if (!token) return;

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/v1/unsubscribe/preferences?token=${token}`);
      const data = await response.json();

      if (response.ok && data.contact) {
        setPreferences(data.contact.emailPreferences || {
          marketing: true,
          transactional: true,
          newsletter: true,
          promotional: true,
        });
        setShowPreferences(true);
      }
    } catch (error) {
      console.error('Failed to load preferences:', error);
    }
  };

  const savePreferences = async () => {
    if (!token) return;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/v1/unsubscribe/preferences?token=${token}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(preferences),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update preferences');
      }

      setState(prev => ({ ...prev, loading: false }));
      setShowPreferences(false);
      alert('Preferences updated successfully!');
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to update preferences.',
      }));
    }
  };

  const handleClose = () => {
    // Try to close the window (works if opened in new tab)
    if (window.opener) {
      window.close();
    } else {
      // If can't close, go to home page
      window.location.href = '/';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl relative">
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          aria-label="Close"
        >
          <X className="h-5 w-5 text-gray-500 dark:text-gray-400" />
        </button>

        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
            <Mail className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          </div>
          <CardTitle className="text-2xl">
            {state.loading 
              ? 'Processing...' 
              : state.success 
                ? 'Unsubscribed Successfully' 
                : state.error 
                  ? 'Error' 
                  : 'Confirm Unsubscribe'}
          </CardTitle>
          <CardDescription>
            {state.loading 
              ? 'Please wait while we process your request' 
              : state.email 
                ? `Email: ${state.email}` 
                : ''}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {state.loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          )}

          {/* Already Unsubscribed */}
          {!state.loading && state.success && (
            <>
              <div className="flex items-center justify-center py-4">
                <CheckCircle2 className="h-16 w-16 text-green-600" />
              </div>
              <p className="text-center text-sm text-gray-600 dark:text-gray-400">
                You have been successfully unsubscribed from our mailing list. You will no longer receive marketing emails from us.
              </p>
            </>
          )}

          {/* Not Yet Unsubscribed - Show Confirmation */}
          {!state.loading && !state.success && !state.error && state.email && (
            <>
              <div className="flex items-center justify-center py-4">
                <Mail className="h-16 w-16 text-blue-600" />
              </div>
              <p className="text-center text-sm text-gray-600 dark:text-gray-400">
                Are you sure you want to unsubscribe from our mailing list? You can also manage your email preferences instead.
              </p>
            </>
          )}

          {/* Error State */}
          {!state.loading && state.error && (
            <>
              <div className="flex items-center justify-center py-4">
                <XCircle className="h-16 w-16 text-red-600" />
              </div>
              <p className="text-center text-sm text-red-600 dark:text-red-400">
                {state.error}
              </p>
            </>
          )}

          {/* Preference Center */}
          {showPreferences && (
            <div className="mt-6 space-y-4 p-4 border rounded-lg bg-gray-50 dark:bg-gray-800">
              <h3 className="font-semibold text-sm">Email Preferences</h3>
              <div className="space-y-2">
                {Object.entries(preferences).map(([key, value]) => (
                  <label key={key} className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={value}
                      onChange={(e) => setPreferences(prev => ({ ...prev, [key]: e.target.checked }))}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <span className="text-sm capitalize">{key} Emails</span>
                  </label>
                ))}
              </div>
              <Button
                onClick={savePreferences}
                disabled={state.loading}
                className="w-full"
              >
                {state.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Preferences'}
              </Button>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-col space-y-2">
          {/* Not Yet Unsubscribed - Show Confirmation Buttons */}
          {!state.loading && !state.success && !state.error && state.email && !showPreferences && (
            <>
              <Button
                onClick={handleUnsubscribe}
                disabled={state.loading}
                variant="destructive"
                className="w-full"
              >
                {state.loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : 'Yes, Unsubscribe Me'}
              </Button>
              <Button
                variant="outline"
                onClick={loadPreferences}
                className="w-full"
              >
                Manage Email Preferences Instead
              </Button>
              <Button
                variant="ghost"
                onClick={handleClose}
                className="w-full text-sm"
              >
                No, Keep Me Subscribed
              </Button>
            </>
          )}

          {/* Already Unsubscribed - Show Resubscribe Options */}
          {state.success && !showPreferences && (
            <>
              <Button
                variant="outline"
                onClick={loadPreferences}
                className="w-full"
              >
                Manage Email Preferences
              </Button>
              <Button
                variant="ghost"
                onClick={handleResubscribe}
                disabled={state.loading}
                className="w-full"
              >
                Changed your mind? Resubscribe
              </Button>
            </>
          )}

          {/* Error State - Show Retry */}
          {!state.success && state.error && token && (
            <Button
              onClick={() => checkStatus()}
              disabled={state.loading}
              className="w-full"
            >
              {state.loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : 'Try Again'}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    }>
      <UnsubscribeContent />
    </Suspense>
  );
}

