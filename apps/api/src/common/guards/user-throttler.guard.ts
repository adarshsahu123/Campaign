/**
 * User-Based Throttler Guard
 * 
 * Rate limits per authenticated user (not per IP)
 * Better for authenticated endpoints where you want fair usage per user
 * 
 * Falls back to IP-based if user is not authenticated (public endpoints)
 */

import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerRequest } from '@nestjs/throttler';
import { Request } from 'express';

@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  /**
   * Generate rate limit key based on user ID (if authenticated) or IP (if public)
   * 
   * This ensures:
   * - Authenticated users: Rate limit per userId
   * - Public endpoints: Rate limit per IP address
   */
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const request = req as Request & { user?: { userId?: string } };
    
    // If user is authenticated, use userId for rate limiting
    if (request.user && request.user.userId) {
      return `user:${request.user.userId}`;
    }

    // If workspace is provided in query (for public endpoints with workspace context)
    const workspaceId = request.query?.workspaceId;
    if (workspaceId) {
      // Combine IP + workspace for better isolation
      const clientIp = this.getClientIp(request);
      return `ip:${clientIp}:workspace:${workspaceId}`;
    }

    // Fallback to IP-based rate limiting (for public endpoints)
    const clientIp = this.getClientIp(request);
    return `ip:${clientIp}`;
  }

  /**
   * Get client IP address from request
   */
  private getClientIp(request: Request): string {
    // Try multiple methods to get IP
    return (
      (request.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      (request.headers['x-real-ip'] as string) ||
      request.socket?.remoteAddress ||
      'unknown'
    );
  }
}

