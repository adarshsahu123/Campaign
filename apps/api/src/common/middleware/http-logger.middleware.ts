import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { LoggerService } from '../logger/logger.service';

/**
 * HTTP Logger Middleware
 * 
 * Logs all incoming HTTP requests and outgoing responses
 * Includes: method, URL, status code, response time, user agent
 */
@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext('HTTP');
  }

  use(req: Request, res: Response, next: NextFunction): void {
    const { method, originalUrl, ip, headers } = req;
    const userAgent = headers['user-agent'] || 'unknown';
    const startTime = Date.now();

    // Log request
    this.logger.http(`${method} ${originalUrl}`, {
      method,
      url: originalUrl,
      ip,
      userAgent: userAgent.substring(0, 100), // Truncate long user agents
    });

    // Log response when finished
    res.on('finish', () => {
      const { statusCode } = res;
      const responseTime = Date.now() - startTime;
      
      const logLevel = statusCode >= 400 ? 'error' : statusCode >= 300 ? 'warn' : 'info';
      
      this.logger.logWithMeta(logLevel, `${method} ${originalUrl} ${statusCode}`, {
        method,
        url: originalUrl,
        statusCode,
        responseTime: `${responseTime}ms`,
        ip,
      });
    });

    next();
  }
}

