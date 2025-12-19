import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { WebhookJob } from './webhook-queue.service';
import { SESWebhookService } from './ses-webhook.service';
import { MSG91WebhookService } from './msg91-webhook.service';
import { MetaWebhookService } from './meta-webhook.service';
import { WebhookIdempotencyService } from './webhook-idempotency.service';

@Processor('webhooks', {
  concurrency: 100, // Increased from 50 to 100 for high traffic
  limiter: {
    max: 500,      // Increased from 200 to 500 jobs per second
    duration: 1000, // Per second (500/s rate limit)
  },
})
export class WebhookProcessor extends WorkerHost {
  private readonly logger = new Logger(WebhookProcessor.name);

  constructor(
    private readonly sesWebhookService: SESWebhookService,
    private readonly msg91WebhookService: MSG91WebhookService,
    private readonly metaWebhookService: MetaWebhookService,
    private readonly idempotency: WebhookIdempotencyService,
  ) {
    super();
  }

  async process(job: Job<WebhookJob>): Promise<void> {
    const { provider, payload } = job.data;
    
    this.logger.log(`Processing ${provider} webhook job ${job.id}`);

    try {
      // Extract event ID for idempotency
      const eventId = this.extractEventId(provider, payload);

      if (eventId) {
        // Check if already processed
        const alreadyProcessed = await this.idempotency.isProcessed(eventId);
        if (alreadyProcessed) {
          this.logger.warn(`Webhook ${eventId} already processed, skipping`);
          return;
        }

        // Acquire lock to prevent concurrent processing
        const lockAcquired = await this.idempotency.acquireLock(eventId);
        if (!lockAcquired) {
          this.logger.warn(`Could not acquire lock for ${eventId}, likely processing elsewhere`);
          // Retry after delay
          throw new Error('Lock acquisition failed');
        }

        try {
          // Process webhook based on provider
          await this.processWebhook(provider, payload);

          // Mark as processed
          await this.idempotency.markAsProcessed(eventId, {
            provider,
            jobId: job.id,
          });
        } finally {
          // Always release lock
          await this.idempotency.releaseLock(eventId);
        }
      } else {
        // No event ID, process without idempotency check
        await this.processWebhook(provider, payload);
      }

      this.logger.log(`Successfully processed ${provider} webhook job ${job.id}`);
    } catch (error: any) {
      this.logger.error(`Failed to process ${provider} webhook:`, error);
      throw error; // Re-throw to trigger retry
    }
  }

  private async processWebhook(provider: string, payload: any): Promise<void> {
    switch (provider) {
      case 'ses':
        await this.sesWebhookService.handleNotification(payload);
        break;
      case 'msg91':
        await this.msg91WebhookService.handleDeliveryReport(payload);
        break;
      case 'meta':
        await this.metaWebhookService.handleWebhook(payload);
        break;
      default:
        throw new Error(`Unknown provider: ${provider}`);
    }
  }

  private extractEventId(provider: string, payload: any): string | null {
    switch (provider) {
      case 'ses':
        // SES uses MessageId from the notification
        const message = typeof payload.Message === 'string' 
          ? JSON.parse(payload.Message) 
          : payload.Message;
        return message?.mail?.messageId || null;
      
      case 'msg91':
        // MSG91 uses request_id
        return payload?.request_id || payload?.requestId || null;
      
      case 'meta':
        // Meta uses message ID from statuses or messages array
        const statusId = payload?.entry?.[0]?.changes?.[0]?.value?.statuses?.[0]?.id;
        const messageId = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.id;
        return statusId || messageId || null;
      
      default:
        return null;
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Webhook job ${job.id} completed successfully`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Webhook job ${job.id} failed after ${job.attemptsMade} attempts:`, error.message);
    
    // TODO: Send alert for failed webhooks
    // await this.alerting.send({ type: 'webhook_failed', job, error });
  }

  @OnWorkerEvent('active')
  onActive(job: Job) {
    this.logger.debug(`Started processing webhook job ${job.id}`);
  }
}

