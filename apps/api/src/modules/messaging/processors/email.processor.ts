import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus, Message } from '@viziqo/database';
import { SESProvider } from '../providers/email/ses.provider';
import { SendGridProvider } from '../providers/email/sendgrid.provider';
import { SendMessageJob } from '../services/message-orchestrator.service';
import { WebSocketService } from '@/common/websocket/websocket.service';

@Processor('email', {
  concurrency: 10, // Process 10 emails concurrently
})
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly sesProvider: SESProvider,
    private readonly sendGridProvider: SendGridProvider,
    private readonly configService: ConfigService,
    private readonly wsService: WebSocketService,
  ) {
    super();
  }

  /**
   * Get the active email provider based on EMAIL_PROVIDER env var
   */
  private getEmailProvider() {
    const provider = this.configService.get<string>('EMAIL_PROVIDER') || 'ses';
    
    if (provider === 'sendgrid') {
      return { provider: this.sendGridProvider, name: 'sendgrid' };
    }
    
    return { provider: this.sesProvider, name: 'ses' };
  }

  async process(job: Job<SendMessageJob>): Promise<void> {
    const { messageId, to, subject, content, metadata } = job.data;

    this.logger.log(`Processing email job ${job.id} for message ${messageId}`);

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

      // Get the active provider
      const { provider, name: providerName } = this.getEmailProvider();
      this.logger.log(`Using email provider: ${providerName}`);

      // Note: Campaign images now use public URLs (never expire), so no need to refresh
      // Other S3 URLs in content will remain as-is (presigned URLs for private files)

      // Send email via the selected provider
      const result = await provider.send({
        to,
        subject,
        content,
        metadata: {
          ...metadata,
          messageId, // ✅ ADD messageId to metadata for webhook tracking!
        },
      });

      if (result.success && result.providerMessageId) {
        // Update message with success
        await this.db.message.update({
          where: { id: messageId },
          data: {
            status: MessageStatus.SENT,
            sentAt: new Date(),
            provider: providerName, // ✅ Dynamic provider name
            providerMsgId: result.providerMessageId,
            metadata: {
              ...metadata,
              ...result.metadata,
            },
          },
        });

        this.logger.log(`Email sent successfully: ${messageId}, ProviderId: ${result.providerMessageId}`);
        
        // Check if all campaign messages are complete
        if (metadata?.campaignId) {
          await this.checkAndUpdateCampaignStatus(metadata.campaignId);
        }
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
    this.logger.log(`Email job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Email job ${job.id} failed:`, error);
  }
}

