/**
 * Logger Service
 * 
 * NestJS-compatible logger service using Winston
 * Implements LoggerService interface for seamless integration
 */

import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import { Logger as WinstonLogger } from 'winston';
import { createWinstonLogger } from './winston.config';

@Injectable()
export class LoggerService implements NestLoggerService {
  private context?: string;
  private readonly logger: WinstonLogger;

  constructor() {
    this.logger = createWinstonLogger();
  }

  /**
   * Set the context for all subsequent log messages
   */
  setContext(context: string): void {
    this.context = context;
  }

  /**
   * Log a message at 'log' level (info)
   */
  log(message: string, context?: string): void {
    this.logger.info(message, { context: context || this.context });
  }

  /**
   * Log a message at 'error' level
   */
  error(message: string, trace?: string, context?: string): void {
    this.logger.error(message, {
      context: context || this.context,
      trace,
    });
  }

  /**
   * Log a message at 'warn' level
   */
  warn(message: string, context?: string): void {
    this.logger.warn(message, { context: context || this.context });
  }

  /**
   * Log a message at 'debug' level
   */
  debug(message: string, context?: string): void {
    this.logger.debug(message, { context: context || this.context });
  }

  /**
   * Log a message at 'verbose' level
   */
  verbose(message: string, context?: string): void {
    this.logger.verbose(message, { context: context || this.context });
  }

  /**
   * Log HTTP request
   */
  http(message: string, metadata?: Record<string, unknown>): void {
    this.logger.http(message, {
      context: this.context || 'HTTP',
      ...metadata,
    });
  }

  /**
   * Log with custom metadata
   */
  logWithMeta(
    level: 'info' | 'error' | 'warn' | 'debug' | 'verbose',
    message: string,
    metadata?: Record<string, unknown>,
  ): void {
    this.logger.log(level, message, {
      context: this.context,
      ...metadata,
    });
  }

  /**
   * Log structured data (useful for analytics)
   */
  logStructured(data: {
    level: 'info' | 'error' | 'warn' | 'debug';
    message: string;
    userId?: string;
    workspaceId?: string;
    campaignId?: string;
    action?: string;
    metadata?: Record<string, unknown>;
  }): void {
    this.logger.log(data.level, data.message, {
      context: this.context,
      userId: data.userId,
      workspaceId: data.workspaceId,
      campaignId: data.campaignId,
      action: data.action,
      ...data.metadata,
    });
  }

  /**
   * Get the underlying Winston logger instance
   * (for advanced use cases)
   */
  getWinstonLogger(): WinstonLogger {
    return this.logger;
  }
}
