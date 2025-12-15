/**
 * Structured Error Logger
 * 
 * Provides structured logging for errors with context
 */

interface ErrorLogEntry {
  timestamp: string;
  level: 'error' | 'warning' | 'info';
  message: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  context?: {
    component?: string;
    action?: string;
    userId?: string;
    workspaceId?: string;
    url?: string;
    userAgent?: string;
  };
  metadata?: Record<string, any>;
}

class ErrorLogger {
  private logs: ErrorLogEntry[] = [];
  private maxLogs = 100; // Keep last 100 logs in memory

  /**
   * Log an error with structured data
   */
  log(entry: Omit<ErrorLogEntry, 'timestamp'>) {
    const logEntry: ErrorLogEntry = {
      ...entry,
      timestamp: new Date().toISOString(),
    };

    // Add to in-memory log
    this.logs.push(logEntry);
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      const { level, message, error, context, metadata } = logEntry;
      const logMethod = level === 'error' ? console.error : level === 'warning' ? console.warn : console.log;
      
      logMethod(`[${level.toUpperCase()}] ${message}`, {
        error,
        context,
        metadata,
      });
    }

    // In production, could send to logging service
    // For now, errors are tracked via error-tracking service
  }

  /**
   * Get recent error logs
   */
  getRecentLogs(count: number = 10): ErrorLogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Clear logs
   */
  clear() {
    this.logs = [];
  }

  /**
   * Export logs as JSON
   */
  export(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const errorLogger = new ErrorLogger();

