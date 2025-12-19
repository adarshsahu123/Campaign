/**
 * Production-safe logging utility
 * Only logs in development mode to prevent information leakage in production
 */

const isDevelopment = process.env.NODE_ENV === 'development';

export const logger = {
  log: (...args: any[]) => {
    if (isDevelopment) {
      console.log(...args);
    }
  },
  debug: (...args: any[]) => {
    if (isDevelopment) {
      console.debug(...args);
    }
  },
  warn: (...args: any[]) => {
    // Warnings are always logged, but can be filtered in production
    if (isDevelopment || process.env.ENABLE_WARNINGS === 'true') {
      console.warn(...args);
    }
  },
  error: (...args: any[]) => {
    // Errors are always logged
    console.error(...args);
  },
  info: (...args: any[]) => {
    if (isDevelopment) {
      console.info(...args);
    }
  },
};

