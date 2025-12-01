import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';
import { SESProvider } from '../providers/email/ses.provider';
import { SendMessageJob } from '../services/message-orchestrator.service';

@Processor('email', {
  concurrency: 10, // Process 10 emails concurrently
})
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly sesProvider: SESProvider,
  ) {
    super();
  }

  async process(job: Job<SendMessageJob>): Promise<void> {
    const { messageId, to, subject, content, metadata } = job.data;

    this.logger.log(`Processing email job ${job.id} for message ${messageId}`);

    try {
      // Update status to SENDING
      await this.db.message.update({
        where: { id: messageId },
        data: {
          status: MessageStatus.SENDING,
        },
      });

      // Send email via SES
      const result = await this.sesProvider.send({
        to,
        subject,
        content,
        metadata,
      });

      if (result.success && result.providerMessageId) {
        // Update message with success
        await this.db.message.update({
          where: { id: messageId },
          data: {
            status: MessageStatus.SENT,
            sentAt: new Date(),
            provider: 'ses',
            providerMsgId: result.providerMessageId,
            metadata: {
              ...metadata,
              ...result.metadata,
            },
          },
        });

        this.logger.log(`Email sent successfully: ${messageId}, ProviderId: ${result.providerMessageId}`);
      } else {
        throw new Error(result.error || 'Email send failed');
      }
    } catch (error: any) {
      this.logger.error(`Failed to send email ${messageId}:`, error);

      // Update message with failure
      await this.db.message.update({
        where: { id: messageId },
        data: {
          status: MessageStatus.FAILED,
          failedAt: new Date(),
          errorMessage: error.message,
          errorCode: error.code,
        },
      });

      throw error; // Re-throw to trigger retry
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Email job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Email job ${job.id} failed:`, error);
  }
}

