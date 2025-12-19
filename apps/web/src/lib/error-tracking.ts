/**
 * Error Tracking Service
 * 
 * Centralized error tracking with Sentry integration
 * Falls back to console logging in development
 */

interface ErrorTrackingOptions {
  level?: 'error' | 'warning' | 'info';
  tags?: Record<string, string>;
  extra?: Record<string, any>;
  user?: {
    id?: string;
    email?: string;
    username?: string;
  };
  fingerprint?: string[];
}

class ErrorTrackingService {
  private initialized = false;
  private sentry: any = null;

  /**
   * Initialize error tracking service
   * Sentry is optional - only initializes if NEXT_PUBLIC_SENTRY_DSN is set
   * Note: Sentry is initialized via sentry.client.config.ts for Next.js
   */
  async init() {
    if (this.initialized) return;

    // Only initialize Sentry if DSN is provided (optional)
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      try {
        // Dynamic import - Sentry is already initialized via config files
        const Sentry = await import('@sentry/nextjs');
        
        // Check if Sentry is already initialized (via config files)
        // Sentry config files (sentry.client.config.ts) auto-initialize on import
        // So we just need to use the imported Sentry object
        this.sentry = Sentry;
        this.initialized = true;
        
        if (process.env.NODE_ENV === 'development') {
          console.log('[ErrorTracking] Sentry initialized (via config files)', {
            dsn: process.env.NEXT_PUBLIC_SENTRY_DSN?.substring(0, 20) + '...',
            environment: process.env.NODE_ENV,
          });
        }
      } catch (error) {
        // Sentry not installed or failed to initialize - continue without it
        console.warn('[ErrorTracking] Sentry not available, using console logging:', error);
        this.initialized = true;
      }
    } else {
      // No Sentry DSN - use console logging
      this.initialized = true;
      if (process.env.NODE_ENV === 'development') {
        console.log('[ErrorTracking] Initialized without Sentry (no DSN provided)');
      }
    }
  }

  /**
   * Capture an exception
   */
  async captureException(error: Error, options?: ErrorTrackingOptions) {
    // Ensure initialized
    if (!this.initialized) {
      await this.init();
    }

    const { level = 'error', tags, extra, user, fingerprint } = options || {};

    if (this.sentry) {
      try {
        // Use Sentry's captureException from the imported module
        const eventId = this.sentry.captureException(error, {
          level,
          tags,
          extra,
          user,
          fingerprint,
        });
        
        // Flush to ensure event is sent immediately (especially in development)
        if (this.sentry.flush) {
          const flushed = await this.sentry.flush(2000); // Wait up to 2 seconds
          if (process.env.NODE_ENV === 'development') {
            console.log('[ErrorTracking] Exception captured', {
              eventId,
              flushed,
              error: error.message,
              tags,
              extra,
            });
          }
        } else {
          if (process.env.NODE_ENV === 'development') {
            console.log('[ErrorTracking] Exception captured (no flush available)', {
              eventId,
              error: error.message,
              tags,
              extra,
            });
          }
        }
      } catch (err) {
        console.warn('[ErrorTracking] Failed to capture exception:', err);
      }
    } else {
      // Fallback to console
      if (process.env.NODE_ENV === 'development') {
        console.error('[ErrorTracking] (Sentry not available)', {
          error,
          level,
          tags,
          extra,
          user,
        });
      }
    }
  }

  /**
   * Capture a message
   */
  async captureMessage(message: string, options?: ErrorTrackingOptions) {
    // Ensure initialized
    if (!this.initialized) {
      await this.init();
    }

    const { level = 'info', tags, extra, user } = options || {};

    if (this.sentry) {
      try {
        const eventId = this.sentry.captureMessage(message, {
          level,
          tags,
          extra,
          user,
        });
        
        // Flush to ensure event is sent immediately (especially in development)
        if (this.sentry.flush) {
          const flushed = await this.sentry.flush(2000); // Wait up to 2 seconds
          if (process.env.NODE_ENV === 'development') {
            console.log('[ErrorTracking] Message captured', {
              eventId,
              flushed,
              message,
              level,
              tags,
              extra,
            });
          }
        } else {
          if (process.env.NODE_ENV === 'development') {
            console.log('[ErrorTracking] Message captured (no flush available)', {
              eventId,
              message,
              level,
              tags,
              extra,
            });
          }
        }
      } catch (err) {
        console.warn('[ErrorTracking] Failed to capture message:', err);
      }
    } else {
      // Fallback to console
      if (process.env.NODE_ENV === 'development') {
        console.log('[ErrorTracking] (Sentry not available)', {
          message,
          level,
          tags,
          extra,
          user,
        });
      }
    }
  }

  /**
   * Set user context
   */
  setUser(user: { id?: string; email?: string; username?: string }) {
    if (this.sentry) {
      try {
        this.sentry.setUser(user);
      } catch (err) {
        console.warn('[ErrorTracking] Failed to set user:', err);
      }
    }
  }

  /**
   * Add breadcrumb
   */
  addBreadcrumb(message: string, category?: string, level?: 'error' | 'warning' | 'info', data?: any) {
    if (this.sentry) {
      try {
        this.sentry.addBreadcrumb({
          message,
          category,
          level,
          data,
          timestamp: Date.now() / 1000,
        });
      } catch (err) {
        console.warn('[ErrorTracking] Failed to add breadcrumb:', err);
      }
    }
  }

  /**
   * Set context
   */
  setContext(name: string, context: Record<string, any>) {
    if (this.sentry) {
      try {
        this.sentry.setContext(name, context);
      } catch (err) {
        console.warn('[ErrorTracking] Failed to set context:', err);
      }
    }
  }

  /**
   * Test Sentry connection
   */
  async testConnection(): Promise<boolean> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
      console.warn('[ErrorTracking] No DSN provided');
      return false;
    }

    try {
      await this.init();
      if (this.sentry) {
        // Send a test message with unique identifier
        const testId = `test-${Date.now()}`;
        await this.captureMessage(`Sentry connection test - ${testId}`, {
          level: 'info',
          tags: { 
            test: 'true',
            testId,
            timestamp: new Date().toISOString(),
          },
          extra: {
            testConnection: true,
            testId,
            environment: process.env.NODE_ENV,
          },
        });
        
        console.log('[ErrorTracking] Test message sent to Sentry', { testId });
        return true;
      }
      console.warn('[ErrorTracking] Sentry module not available');
      return false;
    } catch (error) {
      console.error('[ErrorTracking] Test connection failed:', error);
      return false;
    }
  }
}

export const errorTracking = new ErrorTrackingService();

// Initialize on module load
if (typeof window !== 'undefined') {
  errorTracking.init();
}

