import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus, Message } from '@viziqo/database';
import { MSG91Provider } from '../providers/sms/msg91.provider';
import { SendMessageJob } from '../services/message-orchestrator.service';
import { WebSocketService } from '@/common/websocket/websocket.service';
import { ProviderFailoverService } from '../services/provider-failover.service';

@Processor('sms', {
  concurrency: 20, // Process 20 SMS concurrently
})
export class SMSProcessor extends WorkerHost {
  private readonly logger = new Logger(SMSProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly msg91Provider: MSG91Provider,
    private readonly wsService: WebSocketService,
    private readonly providerFailover: ProviderFailoverService,
  ) {
    super();
  }

  async process(job: Job<SendMessageJob>): Promise<void> {
    const { messageId, to, content, dltTemplateId, dltHeader, variables, metadata } = job.data;

    this.logger.log(`Processing SMS job ${job.id} for message ${messageId}`);

    try {
      // Check if message is paused or cancelled before processing
      const message = await this.db.message.findUnique({
        where: { id: messageId },
        select: { status: true, campaignId: true },
      });

      if (!message) {
        this.logger.warn(`Message ${messageId} not found, skipping job`);
        return;
      }

      // Skip if message is paused or cancelled
      if (message.status === MessageStatus.PAUSED || message.status === MessageStatus.CANCELLED) {
        this.logger.log(`Message ${messageId} is ${message.status}, skipping job`);
        return;
      }

      // Also check if campaign is paused or cancelled
      if (message.campaignId) {
        const campaign = await this.db.campaign.findUnique({
          where: { id: message.campaignId },
          select: { status: true },
        });

        if (campaign && (campaign.status === 'PAUSED' || campaign.status === 'CANCELLED')) {
          this.logger.log(`Campaign ${message.campaignId} is ${campaign.status}, skipping message ${messageId}`);
          // Update message status to match campaign
          await this.db.message.update({
            where: { id: messageId },
            data: {
              status: campaign.status === 'PAUSED' ? MessageStatus.PAUSED : MessageStatus.CANCELLED,
            },
          });
          return;
        }
      }
      // Update status to SENDING
      await this.db.message.update({
        where: { id: messageId },
        data: {
          status: MessageStatus.SENDING,
        },
      });

      // Send SMS with automatic failover
      const result = await this.providerFailover.sendSMSWithFailover({
        to,
        content,
        dltTemplateId,
        dltHeader,
        variables,
        metadata,
      });

      const providerName = result.metadata?.providerUsed || 'msg91';

      if (result.success && result.providerMessageId) {
        // Update message with success
        await this.db.message.update({
          where: { id: messageId },
          data: {
            status: MessageStatus.SENT,
            sentAt: new Date(),
            provider: providerName,
            providerMsgId: result.providerMessageId,
            metadata: {
              ...metadata,
              ...result.metadata,
              dltTemplateId,
              dltHeader,
            },
          },
        });

        this.logger.log(`SMS sent successfully: ${messageId}, ProviderId: ${result.providerMessageId}`);
        
        // Check if all campaign messages are complete
        if (metadata?.campaignId) {
          await this.checkAndUpdateCampaignStatus(metadata.campaignId);
        }
      } else {
        throw new Error(result.error || 'SMS send failed');
      }
    } catch (error: any) {
      this.logger.error(`Failed to send SMS ${messageId}:`, error);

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
        // Get campaign to get workspaceId
        const campaign = await this.db.campaign.findUnique({
          where: { id: campaignId },
          select: { workspaceId: true },
        });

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

        // Emit WebSocket event
        if (campaign?.workspaceId) {
          this.wsService.emitCampaignStatusUpdate(campaign.workspaceId, campaignId, 'SENT');
        }
      }
    } catch (error: any) {
      this.logger.error(`Failed to update campaign status for ${campaignId}:`, error);
      // Don't throw - this is a background update
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`SMS job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`SMS job ${job.id} failed:`, error);
  }
}

