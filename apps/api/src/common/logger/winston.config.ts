/**
 * Winston Logger Configuration
 * 
 * Provides structured logging with:
 * - Daily rotating file logs
 * - Separate error logs
 * - JSON format for production
 * - Pretty format for development
 * - Log retention (14 days)
 */

import * as winston from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';
import { format } from 'winston';

const { combine, timestamp, errors, json, printf, colorize, align } = format;

/**
 * Custom format for development (human-readable)
 */
const devFormat = printf(({ level, message, timestamp, context, trace, ...metadata }) => {
  let msg = `${timestamp} [${level}] ${context ? `[${context}] ` : ''}${message}`;
  
  // Add metadata if present
  if (Object.keys(metadata).length > 0) {
    msg += `\n${JSON.stringify(metadata, null, 2)}`;
  }
  
  // Add stack trace for errors
  if (trace) {
    msg += `\n${trace}`;
  }
  
  return msg;
});

/**
 * Custom format for production (JSON)
 */
const prodFormat = combine(
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  json(),
);

/**
 * Create Winston logger instance
 */
export const createWinstonLogger = (): winston.Logger => {
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  const transports: winston.transport[] = [
    // Console transport (always enabled)
    new winston.transports.Console({
      format: isDevelopment
        ? combine(
            colorize(),
            timestamp({ format: 'HH:mm:ss' }),
            align(),
            devFormat,
          )
        : prodFormat,
    }),
  ];

  // File transports (disabled in test environment)
  if (process.env.NODE_ENV !== 'test') {
    // Combined logs (all levels)
    transports.push(
      new DailyRotateFile({
        filename: 'logs/combined-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxFiles: '14d', // Keep logs for 14 days
        maxSize: '20m', // Max 20MB per file
        format: prodFormat,
      }),
    );

    // Error logs (errors only)
    transports.push(
      new DailyRotateFile({
        level: 'error',
        filename: 'logs/error-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxFiles: '30d', // Keep error logs for 30 days
        maxSize: '20m',
        format: prodFormat,
      }),
    );

    // HTTP logs (for request tracking)
    transports.push(
      new DailyRotateFile({
        level: 'http',
        filename: 'logs/http-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxFiles: '7d', // Keep HTTP logs for 7 days
        maxSize: '50m', // HTTP logs can be larger
        format: prodFormat,
      }),
    );
  }

  return winston.createLogger({
    level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
    levels: winston.config.npm.levels,
    transports,
    // Don't exit on uncaught exceptions
    exitOnError: false,
    // Handle uncaught exceptions
    exceptionHandlers: [
      new DailyRotateFile({
        filename: 'logs/exceptions-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxFiles: '30d',
        format: prodFormat,
      }),
    ],
    // Handle unhandled promise rejections
    rejectionHandlers: [
      new DailyRotateFile({
        filename: 'logs/rejections-%DATE%.log',
        datePattern: 'YYYY-MM-DD',
        maxFiles: '30d',
        format: prodFormat,
      }),
    ],
  });
};

