/**
 * Graceful Degradation Utilities
 * 
 * Provides fallbacks when features fail
 */

import { errorTracking } from './error-tracking';

interface DegradationOptions {
  feature: string;
  fallback?: () => void;
  silent?: boolean;
}

/**
 * Execute a function with graceful degradation
 * If it fails, execute fallback and log the error
 */
export async function withGracefulDegradation<T>(
  fn: () => Promise<T>,
  options: DegradationOptions
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    // Log the degradation
    errorTracking.captureMessage(
      `Feature degradation: ${options.feature}`,
      {
        level: 'warning',
        tags: {
          feature: options.feature,
          type: 'degradation',
        },
        extra: {
          error: error instanceof Error ? error.message : String(error),
        },
      }
    );

    if (!options.silent && process.env.NODE_ENV === 'development') {
      console.warn(`[GracefulDegradation] Feature "${options.feature}" failed, using fallback`, error);
    }

    // Execute fallback if provided
    if (options.fallback) {
      try {
        options.fallback();
      } catch (fallbackError) {
        console.error('[GracefulDegradation] Fallback also failed', fallbackError);
      }
    }

    return null;
  }
}

/**
 * Create a degraded version of a feature
 */
export function createDegradedFeature<T>(
  featureName: string,
  implementation: () => Promise<T>,
  fallback: T
): () => Promise<T> {
  return async () => {
    const result = await withGracefulDegradation(implementation, {
      feature: featureName,
      silent: true,
    });

    return result ?? fallback;
  };
}

/**
 * Check if a feature is available
 */
export async function isFeatureAvailable(
  checkFn: () => Promise<boolean>,
  timeout: number = 5000
): Promise<boolean> {
  try {
    const result = await Promise.race([
      checkFn(),
      new Promise<boolean>((resolve) => 
        setTimeout(() => resolve(false), timeout)
      ),
    ]);
    return result;
  } catch {
    return false;
  }
}

