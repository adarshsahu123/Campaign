import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { WebhookQueueService } from './webhook-queue.service';

/**
 * Backup webhook payloads for disaster recovery
 * Useful if app is down and provider retries are exhausted
 */
@Injectable()
export class WebhookBackupService {
  private readonly logger = new Logger(WebhookBackupService.name);

  constructor(
    private readonly db: DatabaseService,
    @Inject(forwardRef(() => WebhookQueueService))
    private readonly webhookQueue: WebhookQueueService,
  ) {}

  /**
   * Store webhook payload for backup/forensics
   * Now called AFTER Redis queue (queue-first approach)
   * If PostgreSQL is down, webhook is already in Redis queue
   */
  async backupWebhook(data: {
    provider: string;
    eventId: string; // Required
    payload: any;
    receivedAt: Date;
    headers?: Record<string, string>;
  }): Promise<string> {
    try {
      const payloadSize = JSON.stringify(data.payload).length;
      
      // Check if already exists (idempotency via unique constraint)
      const existing = await this.db.webhookBackup.findFirst({
        where: {
          provider: data.provider,
          eventId: data.eventId,
        },
      });

      if (existing) {
        this.logger.warn(`Webhook already exists: ${data.provider}/${data.eventId}`);
        return existing.id;
      }

      const backup = await this.db.webhookBackup.create({
        data: {
          provider: data.provider,
          eventId: data.eventId,
          payload: data.payload as any,
          receivedAt: data.receivedAt,
          headers: data.headers as any,
          payloadSize, // Will work after Prisma regeneration
          status: 'PENDING',
        },
      });

      this.logger.log(`Backed up ${data.provider} webhook: ${backup.id} (${payloadSize} bytes)`);
      return backup.id;
    } catch (error: any) {
      // If unique constraint violation, webhook already exists
      if (error.code === 'P2002' || error.code === 11000) {
        this.logger.warn(`Duplicate webhook ignored: ${data.provider}/${data.eventId}`);
        return 'duplicate';
      }
      
      this.logger.error('Failed to backup webhook:', error);
      // Don't throw - backup failure shouldn't block processing
      return '';
    }
  }

  /**
   * Mark webhook as processed
   */
  async markProcessed(backupId: string): Promise<void> {
    if (!backupId) return;
    
    try {
      await this.db.webhookBackup.update({
        where: { id: backupId },
        data: {
          status: 'PROCESSED',
          processedAt: new Date(),
        },
      });
    } catch (error: any) {
      this.logger.error('Failed to mark webhook as processed:', error);
    }
  }

  /**
   * Mark webhook as failed
   */
  async markFailed(backupId: string, error: string): Promise<void> {
    if (!backupId) return;
    
    try {
      await this.db.webhookBackup.update({
        where: { id: backupId },
        data: {
          status: 'FAILED',
          errorMessage: error,
          processedAt: new Date(),
        },
      });
    } catch (error: any) {
      this.logger.error('Failed to mark webhook as failed:', error);
    }
  }

  /**
   * Get unprocessed webhooks (for recovery)
   */
  async getUnprocessedWebhooks(provider?: string, limit = 100): Promise<any[]> {
    return this.db.webhookBackup.findMany({
      where: {
        status: 'PENDING',
        ...(provider && { provider }),
      },
      orderBy: { receivedAt: 'asc' },
      take: limit,
    });
  }

  /**
   * Replay unprocessed webhooks with batching and back-pressure
   * Call this after app comes back online
   */
  async replayUnprocessedWebhooks(provider?: string, batchSize = 50): Promise<number> {
    const unprocessed = await this.getUnprocessedWebhooks(provider, 1000); // Max 1000 at a time
    
    this.logger.log(`Found ${unprocessed.length} unprocessed webhooks to replay`);

    let replayedCount = 0;

    // Process in batches to avoid flooding the system
    for (let i = 0; i < unprocessed.length; i += batchSize) {
      const batch = unprocessed.slice(i, i + batchSize);
      
      this.logger.log(`Replaying batch ${Math.floor(i / batchSize) + 1} (${batch.length} webhooks)`);

      const promises = batch.map(async (backup) => {
        try {
          // Check if already replayed (idempotency)
          if (backup.replayedAt) {
            this.logger.debug(`Webhook ${backup.id} already replayed, skipping`);
            return false;
          }

          // Queue for processing with idempotency
          await this.webhookQueue.queueWebhook({
            provider: backup.provider as any,
            eventId: backup.eventId,
            payload: backup.payload,
            receivedAt: backup.receivedAt,
          });

          // Mark as replayed (not processed yet - that happens in worker)
          await this.db.webhookBackup.update({
            where: { id: backup.id },
            data: {
              status: 'REPLAYED',
              replayedAt: new Date(), // Will work after Prisma regeneration
            },
          });

          return true;
        } catch (error: any) {
          this.logger.error(`Failed to replay webhook ${backup.id}:`, error);
          await this.markFailed(backup.id, error.message);
          return false;
        }
      });

      const results = await Promise.allSettled(promises);
      const batchSuccess = results.filter(r => r.status === 'fulfilled' && r.value === true).length;
      replayedCount += batchSuccess;

      // Back-pressure: small delay between batches
      if (i + batchSize < unprocessed.length) {
        await new Promise(resolve => setTimeout(resolve, 100)); // 100ms delay
      }
    }

    this.logger.log(`Replayed ${replayedCount} webhooks successfully`);
    return replayedCount;
  }

  /**
   * Clean old processed webhooks (keep for 30 days)
   */
  async cleanOldBackups(): Promise<void> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const result = await this.db.webhookBackup.deleteMany({
      where: {
        status: 'PROCESSED',
        processedAt: {
          lt: thirtyDaysAgo,
        },
      },
    });

    this.logger.log(`Cleaned ${result.count} old webhook backups`);
  }
}

