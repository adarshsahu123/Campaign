import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

export interface WebhookJob {
  provider: 'ses' | 'msg91' | 'gupshup';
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
  ) {}

  /**
   * Queue webhook for async processing
   */
  async queueWebhook(job: WebhookJob): Promise<void> {
    try {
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
            age: 86400, // Keep completed jobs for 24 hours
            count: 1000, // Keep last 1000 completed jobs
          },
          removeOnFail: false, // Keep failed jobs for inspection
        },
      );

      this.logger.log(`Queued ${job.provider} webhook for processing`);
    } catch (error: any) {
      this.logger.error(`Failed to queue webhook:`, error);
      throw error;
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

