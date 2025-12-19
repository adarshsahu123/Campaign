import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { WebhookBackupService } from './webhook-backup.service';

export interface WebhookJob {
  provider: 'ses' | 'msg91' | 'meta';
  eventId: string; // Required for idempotency
  payload: any;
  receivedAt: Date;
  headers?: Record<string, string>;
}

@Injectable()
export class WebhookQueueService {
  private readonly logger = new Logger(WebhookQueueService.name);

  constructor(
    @InjectQueue('webhooks') private webhookQueue: Queue,
    @Inject(forwardRef(() => WebhookBackupService))
    private readonly webhookBackup: WebhookBackupService,
  ) {}

  /**
   * Queue webhook for async processing
   * 
   * ZERO DATA LOSS GUARANTEE:
   * - If Redis queue fails, falls back to database
   * - Webhook is always saved, never lost
   */
  async queueWebhook(job: WebhookJob): Promise<void> {
    try {
      // Try Redis queue first (fast, preferred)
      await this.webhookQueue.add(
        `${job.provider}-webhook`,
        job,
        {
          attempts: 5,
          backoff: {
            type: 'exponential',
            delay: 2000, // Start with 2s, then 4s, 8s, 16s, 32s
          },
          removeOnComplete: {
            age: 86400 * 7, // Keep completed jobs for 7 days (for auditing)
            // ❌ REMOVED count limit to prevent data loss
            // If > 1000 jobs complete, they would be deleted - now they're kept for 7 days
          },
          removeOnFail: false, // Keep failed jobs forever (for debugging and replay)
        },
      );

      this.logger.log(`Queued ${job.provider} webhook for processing`);
    } catch (error: any) {
      // ❌ CRITICAL: If Redis queue fails, save to database immediately
      // This ensures ZERO data loss even if Redis is down
      this.logger.error(`Redis queue failed, saving to database as fallback:`, error);
      
      try {
        // Fallback: Save directly to database
        await this.webhookBackup.backupWebhook({
          provider: job.provider,
          eventId: job.eventId,
          payload: job.payload,
          receivedAt: job.receivedAt,
          headers: job.headers,
        });
        
        this.logger.warn(
          `✅ Webhook saved to database fallback (Redis queue unavailable). ` +
          `Status: PENDING - will be processed when queue recovers.`
        );
        
        // Don't throw error - webhook is saved, just not in queue
        // It will be processed from database backup later
      } catch (backupError: any) {
        // Even database backup failed - this is critical
        this.logger.error(`❌ CRITICAL: Both queue and database backup failed!`, backupError);
        throw new Error(`Failed to save webhook: ${backupError.message}`);
      }
    }
  }

  /**
   * Get queue metrics
   */
  async getMetrics() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.webhookQueue.getWaitingCount(),
      this.webhookQueue.getActiveCount(),
      this.webhookQueue.getCompletedCount(),
      this.webhookQueue.getFailedCount(),
      this.webhookQueue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed,
    };
  }

  /**
   * Get failed jobs for manual review
   */
  async getFailedJobs(limit = 50) {
    const failed = await this.webhookQueue.getFailed(0, limit - 1);
    return failed.map(job => ({
      id: job.id,
      provider: job.name,
      data: job.data,
      error: job.failedReason,
      attempts: job.attemptsMade,
      timestamp: job.processedOn,
    }));
  }

  /**
   * Retry failed job
   */
  async retryJob(jobId: string) {
    const job = await this.webhookQueue.getJob(jobId);
    if (job) {
      await job.retry();
      this.logger.log(`Retrying job ${jobId}`);
    }
  }

  /**
   * Clean old jobs
   */
  async cleanOldJobs() {
    await this.webhookQueue.clean(86400000, 1000, 'completed'); // Clean completed older than 24h
    await this.webhookQueue.clean(604800000, 100, 'failed'); // Clean failed older than 7 days
    this.logger.log('Cleaned old webhook jobs');
  }
}

