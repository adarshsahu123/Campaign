/**
 * Sentry Server Configuration
 * This file configures Sentry for the server side (API routes, SSR)
 */

import * as Sentry from '@sentry/nextjs';

// Only initialize Sentry in production or if explicitly enabled
const shouldInitSentry = process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_SENTRY_ENABLED === 'true';

Sentry.init({
  dsn: shouldInitSentry ? process.env.NEXT_PUBLIC_SENTRY_DSN : undefined,
  
  // Adjust this value in production, or use tracesSampler for greater control
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  
  // Disable debug logging
  debug: false,
  
  environment: process.env.NODE_ENV || 'development',
});

