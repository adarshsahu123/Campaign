import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus, Message } from '@viziqo/database';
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
        
        // Check if all campaign messages are complete
        if (metadata?.campaignId) {
          await this.checkAndUpdateCampaignStatus(metadata.campaignId);
        }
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

      // Check if all campaign messages are complete (even if this one failed)
      if (metadata?.campaignId) {
        await this.checkAndUpdateCampaignStatus(metadata.campaignId);
      }

      throw error; // Re-throw to trigger retry
    }
  }

  /**
   * Check if all messages in a campaign are complete and update campaign status
   */
  private async checkAndUpdateCampaignStatus(campaignId: string): Promise<void> {
    try {
      // Get all messages for this campaign
      const messages = await this.db.message.findMany({
        where: { campaignId },
        select: { status: true },
      });

      if (messages.length === 0) return;

      // Check if all messages are in a final state
      const allComplete = messages.every((m: Message) => 
        m.status === MessageStatus.SENT || 
        m.status === MessageStatus.DELIVERED || 
        m.status === MessageStatus.FAILED || 
        m.status === MessageStatus.BOUNCED
      );

      if (allComplete) {
        // Update campaign status to SENT
        await this.db.campaign.update({
          where: { id: campaignId },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            completedAt: new Date(),
          },
        });
        
        this.logger.log(`Campaign ${campaignId} status updated to SENT`);
      }
    } catch (error: any) {
      this.logger.error(`Failed to update campaign status for ${campaignId}:`, error);
      // Don't throw - this is a background update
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

