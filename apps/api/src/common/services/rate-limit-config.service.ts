/**
 * Rate Limit Configuration Service
 * 
 * Loads rate limits from database (not hardcoded!)
 * Allows changing limits without redeployment
 * Caches in memory for performance
 */

import { Injectable, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { LoggerService } from '../logger/logger.service';

interface RateLimitValue {
  limit: number;
  ttl: number;
}

interface RateLimitMap {
  [key: string]: RateLimitValue;
}

@Injectable()
export class RateLimitConfigService implements OnModuleInit {
  private rateLimits: RateLimitMap = {};
  private lastLoaded: Date | null = null;
  private readonly CACHE_TTL = 60000; // Reload every 60 seconds

  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('RateLimitConfigService');
  }

  /**
   * Load rate limits on module initialization
   */
  async onModuleInit() {
    await this.loadRateLimits();
  }

  /**
   * Load rate limits from database
   */
  async loadRateLimits(): Promise<void> {
    try {
      const configs = await this.db.rateLimitConfig.findMany({
        where: { isActive: true },
      });

      // Convert to map for fast lookup
      this.rateLimits = configs.reduce((acc: RateLimitMap, config: any) => {
        acc[config.key] = {
          limit: config.limit,
          ttl: config.ttl,
        };
        return acc;
      }, {} as RateLimitMap);

      this.lastLoaded = new Date();

      this.logger.log(
        `Loaded ${configs.length} rate limit configurations - Keys: ${Object.keys(this.rateLimits).join(', ')}`,
      );
    } catch (error) {
      this.logger.error('Failed to load rate limits from database', error.stack);
      // Use defaults if database load fails
      this.useDefaults();
    }
  }

  /**
   * Get rate limit for a specific key
   * Auto-reloads from database if cache expired
   */
  async getRateLimit(key: string): Promise<RateLimitValue> {
    // Auto-reload if cache expired
    if (this.shouldReload()) {
      await this.loadRateLimits();
    }

    // Return from cache
    const limit = this.rateLimits[key];
    if (!limit) {
      this.logger.warn(`Rate limit key not found: ${key}, using defaults`);
      return this.getDefault(key);
    }

    return limit;
  }

  /**
   * Get all rate limits (for admin dashboard)
   */
  async getAllRateLimits() {
    return this.db.rateLimitConfig.findMany({
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });
  }

  /**
   * Update rate limit (admin only)
   */
  async updateRateLimit(
    key: string,
    limit: number,
    ttl: number,
    updatedBy: string,
  ) {
    const updated = await this.db.rateLimitConfig.update({
      where: { key },
      data: {
        limit,
        ttl,
        updatedBy,
        updatedAt: new Date(),
      },
    });

    // Reload cache immediately
    await this.loadRateLimits();

    this.logger.log(`Rate limit updated: ${key} (limit: ${limit}, ttl: ${ttl}ms, updatedBy: ${updatedBy})`);

    return updated;
  }

  /**
   * Check if cache should be reloaded
   */
  private shouldReload(): boolean {
    if (!this.lastLoaded) return true;
    const elapsed = Date.now() - this.lastLoaded.getTime();
    return elapsed > this.CACHE_TTL;
  }

  /**
   * Use default values if database fails
   */
  private useDefaults(): void {
    this.rateLimits = {
      TEST_EMAIL: { limit: 5, ttl: 60000 },
      SEND_CAMPAIGN: { limit: 5, ttl: 60000 },
      AUTH_LOGIN: { limit: 5, ttl: 60000 },
      AUTH_REGISTER: { limit: 3, ttl: 60000 },
      AUTH_REFRESH: { limit: 10, ttl: 60000 },
      BULK_IMPORT: { limit: 10, ttl: 60000 },
      CREATE_RESOURCE: { limit: 20, ttl: 60000 },
      UPDATE_RESOURCE: { limit: 30, ttl: 60000 },
      DUPLICATE_RESOURCE: { limit: 10, ttl: 60000 },
      READ_RESOURCE: { limit: 100, ttl: 60000 },
      WEBHOOK: { limit: 1000, ttl: 60000 },
      PUBLIC_ENDPOINT: { limit: 30, ttl: 60000 },
    };
    this.lastLoaded = new Date();
    this.logger.warn('Using default rate limits (database load failed)');
  }

  /**
   * Get default value for a key
   */
  private getDefault(key: string): RateLimitValue {
    const defaults: RateLimitMap = {
      TEST_EMAIL: { limit: 5, ttl: 60000 },
      SEND_CAMPAIGN: { limit: 5, ttl: 60000 },
      AUTH_LOGIN: { limit: 5, ttl: 60000 },
      AUTH_REGISTER: { limit: 3, ttl: 60000 },
      AUTH_REFRESH: { limit: 10, ttl: 60000 },
      BULK_IMPORT: { limit: 10, ttl: 60000 },
      CREATE_RESOURCE: { limit: 20, ttl: 60000 },
      UPDATE_RESOURCE: { limit: 30, ttl: 60000 },
      DUPLICATE_RESOURCE: { limit: 10, ttl: 60000 },
      READ_RESOURCE: { limit: 100, ttl: 60000 },
      WEBHOOK: { limit: 1000, ttl: 60000 },
      PUBLIC_ENDPOINT: { limit: 30, ttl: 60000 },
    };

    return defaults[key] || { limit: 20, ttl: 60000 }; // Fallback
  }

  /**
   * Force reload from database (useful after updates)
   */
  async forceReload(): Promise<void> {
    await this.loadRateLimits();
  }
}

