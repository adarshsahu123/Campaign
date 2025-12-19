/**
 * Sentry Client Configuration
 * This file configures Sentry for the browser/client side
 */

import * as Sentry from '@sentry/nextjs';

// Only initialize Sentry in production or if explicitly enabled
const shouldInitSentry = process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_SENTRY_ENABLED === 'true';

Sentry.init({
  dsn: shouldInitSentry ? process.env.NEXT_PUBLIC_SENTRY_DSN : undefined,
  
  // Adjust this value in production, or use tracesSampler for greater control
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  
  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  // Reduced to false to reduce noise - set to true if you need detailed debugging
  debug: false,
  
  environment: process.env.NODE_ENV || 'development',
  
  // Filter out known non-critical errors
  beforeSend(event, hint) {
    // Always allow test messages/errors through
    if (event.tags?.test === 'true' || event.extra?.testConnection || event.extra?.testPage) {
      console.log('[Sentry] Allowing test event through:', event.message || event.exception?.values?.[0]?.value);
      return event;
    }
    
    // Don't send network errors (handled by retry logic)
    if (event.exception) {
      const error = hint.originalException;
      if (error instanceof Error) {
        // Filter out network errors
        if (
          error.message.includes('Failed to fetch') ||
          error.message.includes('NetworkError') ||
          error.message.includes('AbortError') ||
          error.message.includes('Load failed')
        ) {
          return null;
        }
      }
    }
    
    return event;
  },
  
  // Ignore certain errors
  ignoreErrors: [
    // Browser extensions
    'top.GLOBALS',
    'originalCreateNotification',
    'canvas.contentDocument',
    'MyApp_RemoveAllHighlights',
    'atomicFindClose',
    // Network errors (handled by retry)
    'NetworkError',
    'Failed to fetch',
    'AbortError',
  ],
});

