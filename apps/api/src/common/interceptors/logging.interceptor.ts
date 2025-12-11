/**
 * Logging Interceptor
 * 
 * Logs all HTTP requests and responses with:
 * - Request method, URL, user
 * - Response status, duration
 * - Error details (if any)
 */

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { LoggerService } from '../logger/logger.service';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: LoggerService) {
    this.logger.setContext('HTTP');
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const { method, url, headers, body, query } = request;
    const userAgent = headers['user-agent'] || 'Unknown';
    const userId = request.user?.userId || 'Anonymous';
    const startTime = Date.now();

    // Log request
    this.logger.http(`${method} ${url}`, {
      method,
      url,
      userId,
      userAgent,
      query: Object.keys(query).length > 0 ? query : undefined,
      // Don't log sensitive data in body (passwords, tokens, etc.)
      bodySize: body ? JSON.stringify(body).length : 0,
    });

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startTime;
        const { statusCode } = response;

        this.logger.http(`${method} ${url} ${statusCode} - ${duration}ms`, {
          method,
          url,
          userId,
          statusCode,
          duration,
        });
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        const statusCode = error.status || 500;

        this.logger.error(
          `${method} ${url} ${statusCode} - ${duration}ms`,
          error.stack,
          'HTTP',
        );

        this.logger.logWithMeta('error', 'Request failed', {
          method,
          url,
          userId,
          statusCode,
          duration,
          errorMessage: error.message,
          errorName: error.name,
        });

        return throwError(() => error);
      }),
    );
  }
}

