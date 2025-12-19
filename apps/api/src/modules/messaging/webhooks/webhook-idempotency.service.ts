import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import type { RedisClient } from 'bullmq';

@Injectable()
export class WebhookIdempotencyService {
  private readonly logger = new Logger(WebhookIdempotencyService.name);
  private readonly WEBHOOK_PREFIX = 'webhook:processed:';
  private readonly TTL = 604800; // 7 days in seconds
  private redis: RedisClient;

  constructor(@InjectQueue('webhooks') private webhookQueue: Queue) {
    // Get Redis client from BullMQ queue
    this.initRedis();
  }

  private async initRedis() {
    this.redis = await this.webhookQueue.client;
  }

  /**
   * Check if webhook was already processed
   */
  async isProcessed(eventId: string): Promise<boolean> {
    try {
      if (!this.redis) await this.initRedis();
      const key = `${this.WEBHOOK_PREFIX}${eventId}`;
      const exists = await this.redis.exists(key);
      return exists === 1;
    } catch (error: any) {
      this.logger.error(`Failed to check idempotency for ${eventId}:`, error);
      // On Redis failure, assume not processed to avoid data loss
      return false;
    }
  }

  /**
   * Mark webhook as processed
   */
  async markAsProcessed(eventId: string, metadata?: any): Promise<void> {
    try {
      if (!this.redis) await this.initRedis();
      const key = `${this.WEBHOOK_PREFIX}${eventId}`;
      const value = JSON.stringify({
        processedAt: new Date().toISOString(),
        ...metadata,
      });
      
      await this.redis.setex(key, this.TTL, value);
      this.logger.debug(`Marked webhook ${eventId} as processed`);
    } catch (error: any) {
      this.logger.error(`Failed to mark webhook as processed:`, error);
      // Don't throw - this is not critical for data integrity
    }
  }

  /**
   * Get processing info for a webhook
   */
  async getProcessingInfo(eventId: string): Promise<any | null> {
    try {
      if (!this.redis) await this.initRedis();
      const key = `${this.WEBHOOK_PREFIX}${eventId}`;
      const value = await this.redis.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error: any) {
      this.logger.error(`Failed to get processing info:`, error);
      return null;
    }
  }

  /**
   * Acquire lock for processing (prevents concurrent processing)
   */
  async acquireLock(eventId: string, ttlSeconds = 60): Promise<boolean> {
    try {
      if (!this.redis) await this.initRedis();
      const lockKey = `${this.WEBHOOK_PREFIX}lock:${eventId}`;
      const result = await this.redis.set(lockKey, '1', 'EX', ttlSeconds, 'NX');
      return result === 'OK';
    } catch (error: any) {
      this.logger.error(`Failed to acquire lock:`, error);
      return false;
    }
  }

  /**
   * Release lock
   */
  async releaseLock(eventId: string): Promise<void> {
    try {
      if (!this.redis) await this.initRedis();
      const lockKey = `${this.WEBHOOK_PREFIX}lock:${eventId}`;
      await this.redis.del(lockKey);
    } catch (error: any) {
      this.logger.error(`Failed to release lock:`, error);
    }
  }
}

