/**
 * Rate Limiting Decorators for VIZIQO
 * 
 * Provides semantic, reusable rate limit presets for common scenarios.
 * Uses @nestjs/throttler with custom UserThrottlerGuard (user-based, not IP-based)
 * 
 * How it works:
 * - Authenticated users: Rate limit per userId (fair usage per user)
 * - Public endpoints: Rate limit per IP address (DDoS protection)
 * 
 * Usage:
 * ```typescript
 * @Post(':id/send-test')
 * @UseGuards(JwtAuthGuard)
 * @RateLimits.TEST_EMAIL()  // 5 per minute per USER (not per IP)
 * async sendTest() { }
 * ```
 */

import { Throttle } from '@nestjs/throttler';

/**
 * Rate limit presets for different endpoint types
 * 
 * 🔑 KEY: All authenticated endpoints use PER-USER limits
 * 🌐 KEY: All public endpoints use PER-IP limits
 */
export const RateLimits = {
  /**
   * 🔴 CRITICAL - Costs money (SES charges per email)
   * Limit: 5 per minute PER USER
   * Use for: Test email sending
   */
  TEST_EMAIL: () => Throttle({ short: { limit: 5, ttl: 60000 } }),

  /**
   * 🔴 CRITICAL - Triggers bulk sending (expensive!)
   * Limit: 5 per minute PER USER
   * Use for: Campaign sending, resending
   */
  SEND_CAMPAIGN: () => Throttle({ short: { limit: 5, ttl: 60000 } }),

  /**
   * 🟡 IMPORTANT - Prevent brute force attacks
   * Limit: 20 per minute PER IP (public endpoint)
   * Use for: Login endpoint
   */
  AUTH_LOGIN: () => Throttle({ short: { limit: 20, ttl: 60000 } }),

  /**
   * 🟡 IMPORTANT - Prevent spam account creation
   * Limit: 3 per minute PER IP (public endpoint)
   * Use for: Register endpoint
   */
  AUTH_REGISTER: () => Throttle({ short: { limit: 3, ttl: 60000 } }),

  /**
   * 🟡 IMPORTANT - Prevent token refresh abuse
   * Limit: 10 per minute PER USER (authenticated endpoint)
   * Use for: Refresh token endpoint
   */
  AUTH_REFRESH: () => Throttle({ short: { limit: 10, ttl: 60000 } }),

  /**
   * 🟡 IMPORTANT - Prevent email spam/DoS
   * Limit: 3 per minute PER IP (public endpoint)
   * Use for: Password reset, forgot password
   */
  PASSWORD_RESET: () => Throttle({ short: { limit: 3, ttl: 60000 } }),

  /**
   * 🟢 STANDARD - CPU-intensive operation
   * Limit: 10 per minute PER USER
   * Use for: CSV import, bulk operations
   */
  BULK_IMPORT: () => Throttle({ short: { limit: 10, ttl: 60000 } }),

  /**
   * 🟢 STANDARD - Normal resource creation
   * Limit: 20 per minute PER USER
   * Use for: POST endpoints (campaigns, contacts, templates)
   */
  CREATE_RESOURCE: () => Throttle({ medium: { limit: 20, ttl: 60000 } }),

  /**
   * 🟢 STANDARD - Normal resource updates
   * Limit: 30 per minute PER USER
   * Use for: PUT/PATCH endpoints
   */
  UPDATE_RESOURCE: () => Throttle({ medium: { limit: 30, ttl: 60000 } }),

  /**
   * 🟢 STANDARD - Duplicate/clone operations
   * Limit: 10 per minute PER USER
   * Use for: Campaign duplication
   */
  DUPLICATE_RESOURCE: () => Throttle({ short: { limit: 10, ttl: 60000 } }),

  /**
   * 🔵 READ-ONLY - More permissive
   * Limit: 100 per minute PER USER
   * Use for: GET endpoints (lists, details)
   */
  READ_RESOURCE: () => Throttle({ long: { limit: 100, ttl: 60000 } }),

  /**
   * ⚪ HIGH-VOLUME - Webhooks from external services
   * Limit: 1000 per minute PER IP (external services)
   * Use for: SES, MSG91, Meta webhooks
   */
  WEBHOOK: () => Throttle({ default: { limit: 1000, ttl: 60000 } }),

  /**
   * 🟣 PUBLIC - Public endpoints (no auth)
   * Limit: 20 per minute PER IP
   * Use for: Unsubscribe, preference center
   */
  PUBLIC_ENDPOINT: () => Throttle({ medium: { limit: 20, ttl: 60000 } }),

  /**
   * 🟡 IMPORTANT - Prevent form spam/abuse
   * Limit: 10 per minute PER IP (public endpoint)
   * Use for: Form submissions
   */
  SUBMIT_FORM: () => Throttle({ medium: { limit: 10, ttl: 60000 } }),
};

/**
 * Custom rate limit (for special cases)
 * 
 * @param limit - Maximum number of requests
 * @param ttl - Time window in milliseconds
 * 
 * @example
 * ```typescript
 * @CustomRateLimit(100, 60000) // 100 per minute
 * async specialEndpoint() { }
 * ```
 */
export const CustomRateLimit = (limit: number, ttl: number) => {
  return Throttle({ default: { limit, ttl } });
};


