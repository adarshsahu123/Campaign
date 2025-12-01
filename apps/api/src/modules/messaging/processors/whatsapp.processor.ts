import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';
import { GupshupProvider } from '../providers/whatsapp/gupshup.provider';
import { SendMessageJob } from '../services/message-orchestrator.service';

@Processor('whatsapp', {
  concurrency: 15, // Process 15 WhatsApp messages concurrently
})
export class WhatsAppProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsAppProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly gupshupProvider: GupshupProvider,
  ) {
    super();
  }

  async process(job: Job<SendMessageJob>): Promise<void> {
    const { 
      messageId, 
      to, 
      templateId, 
      templateName, 
      variables, 
      mediaUrl, 
      metadata 
    } = job.data;

    this.logger.log(`Processing WhatsApp job ${job.id} for message ${messageId}`);

    try {
      // Update status to SENDING
      await this.db.message.update({
        where: { id: messageId },
        data: {
          status: MessageStatus.SENDING,
        },
      });

      // Send WhatsApp via Gupshup
      // For WhatsApp, content is derived from template, so we pass empty string
      const result = await this.gupshupProvider.send({
        to,
        content: '', // WhatsApp uses templates, not direct content
        templateId,
        templateName,
        variables,
        mediaUrl,
        metadata,
      });

      if (result.success && result.providerMessageId) {
        // Update message with success
        await this.db.message.update({
          where: { id: messageId },
          data: {
            status: MessageStatus.SENT,
            sentAt: new Date(),
            provider: 'gupshup',
            providerMsgId: result.providerMessageId,
            metadata: {
              ...metadata,
              ...result.metadata,
              templateId: templateId || templateName,
            },
          },
        });

        this.logger.log(`WhatsApp sent successfully: ${messageId}, ProviderId: ${result.providerMessageId}`);
      } else {
        throw new Error(result.error || 'WhatsApp send failed');
      }
    } catch (error: any) {
      this.logger.error(`Failed to send WhatsApp ${messageId}:`, error);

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
    this.logger.log(`WhatsApp job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`WhatsApp job ${job.id} failed:`, error);
  }
}

