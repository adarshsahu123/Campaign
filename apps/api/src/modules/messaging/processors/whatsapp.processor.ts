import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus, Message } from '@viziqo/database';
import { MetaProvider } from '../providers/whatsapp/meta.provider';
import { SendMessageJob } from '../services/message-orchestrator.service';
import { WebSocketService } from '@/common/websocket/websocket.service';

@Processor('whatsapp', {
  concurrency: 15, // Process 15 WhatsApp messages concurrently
})
export class WhatsAppProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsAppProcessor.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly metaProvider: MetaProvider,
    private readonly wsService: WebSocketService,
  ) {
    super();
  }

  async process(job: Job<SendMessageJob>): Promise<void> {
    const { 
      messageId, 
      workspaceId,
      to, 
      templateId, 
      templateName, 
      variables, 
      mediaUrl, 
      metadata 
    } = job.data;

    this.logger.log(`Processing WhatsApp job ${job.id} for message ${messageId}`);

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

      // Send WhatsApp via Meta provider
      // For WhatsApp, content is derived from template, so we pass empty string
      // Ensure we have either templateId or templateName
      if (!templateId && !templateName) {
        this.logger.error(`WhatsApp job ${job.id} missing template information. templateId: ${templateId}, templateName: ${templateName}`);
        throw new Error('WhatsApp message requires templateId or templateName');
      }

      // Fetch template from database to get name and language
      let actualTemplateName = templateName;
      let templateLanguage = 'en_US';
      
      // If we only have templateId (bspTemplateId), fetch the template to get the name
      if (!actualTemplateName && templateId) {
        try {
          this.logger.log(`Looking up template by bspTemplateId: ${templateId}, workspaceId: ${workspaceId}`);
          const template = await this.db.waTemplate.findFirst({
            where: { 
              bspTemplateId: templateId,
              workspaceId: workspaceId, // Ensure we're looking in the correct workspace
            },
            select: { name: true, language: true },
          });
          if (template) {
            actualTemplateName = template.name;
            this.logger.log(`Found template: ${template.name} (language: ${template.language})`);
            // Convert language code to Meta format (e.g., 'en' -> 'en_US', 'en_US' stays 'en_US')
            templateLanguage = template.language === 'en' ? 'en_US' : 
                              template.language.includes('_') ? template.language : 
                              `${template.language}_US`;
          } else {
            this.logger.error(`❌ Template not found in database for bspTemplateId: ${templateId}, workspaceId: ${workspaceId}`);
            // Try to find by name as fallback (in case bspTemplateId is actually the name)
            const templateByName = await this.db.waTemplate.findFirst({
              where: { 
                name: templateId,
                workspaceId: workspaceId,
              },
              select: { name: true, language: true },
            });
            if (templateByName) {
              this.logger.warn(`Found template by name instead: ${templateByName.name}`);
              actualTemplateName = templateByName.name;
              templateLanguage = templateByName.language === 'en' ? 'en_US' : 
                                templateByName.language.includes('_') ? templateByName.language : 
                                `${templateByName.language}_US`;
            }
          }
        } catch (error) {
          this.logger.error(`Could not fetch template for bspTemplateId ${templateId}:`, error);
        }
      } else if (actualTemplateName) {
        // If we have templateName, fetch language
        try {
          const template = await this.db.waTemplate.findFirst({
            where: { name: actualTemplateName },
            select: { language: true },
          });
          if (template?.language) {
            // Convert language code to Meta format
            templateLanguage = template.language === 'en' ? 'en_US' : 
                              template.language.includes('_') ? template.language : 
                              `${template.language}_US`;
          }
        } catch (error) {
          this.logger.warn(`Could not fetch template language for ${actualTemplateName}, using default`);
        }
      }

      if (!actualTemplateName) {
        this.logger.error(`WhatsApp job ${job.id} missing template name. templateId: ${templateId}, templateName: ${templateName}`);
        throw new Error('WhatsApp message requires templateName. templateId cannot be used as template name.');
      }

      this.logger.log(`Sending WhatsApp with template: ${actualTemplateName}, language: ${templateLanguage}, variables: ${JSON.stringify(variables || {})}`);

      const result = await this.metaProvider.send({
        to,
        content: '', // WhatsApp uses templates, not direct content
        templateId: undefined, // Don't pass templateId, use templateName instead
        templateName: actualTemplateName,
        variables: variables || {},
        mediaUrl,
        metadata: {
          ...metadata,
          workspaceId, // required for workspace-scoped provider credentials
          templateLanguage,
        },
      });

      if (result.success && result.providerMessageId) {
        // Update message with success
        await this.db.message.update({
          where: { id: messageId },
          data: {
            status: MessageStatus.SENT,
            sentAt: new Date(),
            provider: 'meta',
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
    this.logger.log(`WhatsApp job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`WhatsApp job ${job.id} failed:`, error);
  }
}

