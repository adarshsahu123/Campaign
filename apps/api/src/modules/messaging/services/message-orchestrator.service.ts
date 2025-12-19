import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DatabaseService } from '@/common/database/database.service';
import { Channel, MessageStatus, Contact, Message } from '@viziqo/database';
import { SESProvider } from '../providers/email/ses.provider';
import { MSG91Provider } from '../providers/sms/msg91.provider';
import { MetaProvider } from '../providers/whatsapp/meta.provider';

export interface SendMessageJob {
  messageId: string;
  workspaceId: string;
  campaignId?: string;
  contactId: string;
  channel: Channel;
  to: string;
  from?: string;
  subject?: string;
  content: string | Record<string, any>;
  metadata?: Record<string, any>;
  variables?: Record<string, string>;
  // SMS specific
  dltTemplateId?: string;
  dltHeader?: string;
  // WhatsApp specific
  templateId?: string;
  templateName?: string;
  mediaUrl?: string;
}

@Injectable()
export class MessageOrchestratorService {
  private readonly logger = new Logger(MessageOrchestratorService.name);

  constructor(
    @InjectQueue('email') private readonly emailQueue: Queue,
    @InjectQueue('sms') private readonly smsQueue: Queue,
    @InjectQueue('whatsapp') private readonly whatsappQueue: Queue,
    private readonly db: DatabaseService,
    private readonly sesProvider: SESProvider,
    private readonly msg91Provider: MSG91Provider,
    private readonly metaProvider: MetaProvider,
  ) {}

  /**
   * Queue a message for sending
   */
  async queueMessage(job: SendMessageJob): Promise<void> {
    try {
      // Update message status to QUEUED
      await this.db.message.update({
        where: { id: job.messageId },
        data: {
          status: MessageStatus.QUEUED,
          queuedAt: new Date(),
        },
      });

      // Route to appropriate queue based on channel
      switch (job.channel) {
        case Channel.EMAIL:
          await this.emailQueue.add('send-email', job, {
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 2000,
            },
            removeOnComplete: {
              age: 86400, // Keep completed jobs for 24 hours
            },
            removeOnFail: {
              age: 604800, // Keep failed jobs for 7 days
            },
          });
          break;

        case Channel.SMS:
          await this.smsQueue.add('send-sms', job, {
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 2000,
            },
            removeOnComplete: {
              age: 86400,
            },
            removeOnFail: {
              age: 604800,
            },
          });
          break;

        case Channel.WHATSAPP:
          await this.whatsappQueue.add('send-whatsapp', job, {
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 2000,
            },
            removeOnComplete: {
              age: 86400,
            },
            removeOnFail: {
              age: 604800,
            },
          });
          break;

        default:
          throw new Error(`Unsupported channel: ${job.channel}`);
      }

      this.logger.log(`Message ${job.messageId} queued for ${job.channel}`);
    } catch (error: any) {
      this.logger.error(`Failed to queue message ${job.messageId}:`, error);
      
      // Update message status to FAILED
      await this.db.message.update({
        where: { id: job.messageId },
        data: {
          status: MessageStatus.FAILED,
          failedAt: new Date(),
          errorMessage: error.message,
        },
      });

      throw error;
    }
  }

  /**
   * Queue multiple messages for a campaign
   */
  async queueCampaignMessages(
    campaignId: string,
    workspaceId: string,
    contactIds: string[],
  ): Promise<number> {
    try {
      // Workspace / tenant context for sandbox rules
      const workspace = await this.db.workspace.findUnique({
        where: { id: workspaceId },
        select: {
          id: true,
          name: true,
          tenant: { select: { plan: true } },
          whatsappConfig: true,
          settings: true,
          users: { select: { phone: true } },
          workspaceMembers: { select: { user: { select: { phone: true } } } },
        },
      });

      const tenantPlan = workspace?.tenant?.plan;
      const waCfg = (workspace?.whatsappConfig || null) as any;
      const waIsActive = !!waCfg?.isActive && !!waCfg?.phoneNumberId && !!waCfg?.accessToken;
      const waSandboxMode = !waIsActive && tenantPlan === 'TRIAL';

      // Allowed recipient phones for WhatsApp sandbox mode
      // We require OTP-verified phones stored in workspace.settings.whatsappSandbox.verifiedPhones.
      // (This ensures trial users can only message phone numbers they actually control.)
      const allowedPhones = new Set<string>();
      const addPhone = (p?: string | null) => {
        if (!p) return;
        const digits = String(p).replace(/\D/g, '');
        if (!digits) return;
        allowedPhones.add(digits);
        allowedPhones.add(`+${digits}`);
        // Add India normalization as convenience (existing code defaults to 91)
        const normalized = digits.startsWith('91') ? digits : `91${digits}`;
        allowedPhones.add(normalized);
        allowedPhones.add(`+${normalized}`);
      };
      const sandboxVerified: string[] = Array.isArray((workspace as any)?.settings?.whatsappSandbox?.verifiedPhones)
        ? ((workspace as any).settings.whatsappSandbox.verifiedPhones as string[])
        : [];
      sandboxVerified.forEach((p) => addPhone(p));

      // Get campaign details (include templateId for WhatsApp)
      const campaign = await this.db.campaign.findFirst({
        where: { id: campaignId, workspaceId },
        select: {
          id: true,
          name: true,
          channel: true,
          subject: true,
          content: true,
          templateId: true,
          dltTemplateId: true,
          status: true,
        },
      });

      if (!campaign) {
        throw new Error(`Campaign ${campaignId} not found`);
      }

      // Get contacts
      const contacts = await this.db.contact.findMany({
        where: {
          id: { in: contactIds },
          workspaceId,
        },
      });

      // Check for existing messages to prevent duplicates
      const existingMessages = await this.db.message.findMany({
        where: {
          campaignId: campaign.id,
          contactId: { in: contactIds },
        },
        select: { contactId: true },
      });

      const existingContactIds = new Set(existingMessages.map((m: Message) => m.contactId));

      let queuedCount = 0;

      // Process contacts in batches for transaction efficiency
      const batchSize = 50;
      for (let i = 0; i < contacts.length; i += batchSize) {
        const contactBatch = contacts.slice(i, i + batchSize);
        const messagesToQueue: SendMessageJob[] = [];

        // Create messages in transaction
        await this.db.$transaction(async (tx) => {
          for (const contact of contactBatch) {
            // Skip if message already exists for this contact
            if (existingContactIds.has(contact.id)) {
              this.logger.warn(`Message already exists for contact ${contact.id} in campaign ${campaignId}, skipping`);
              continue;
            }
            // Check consent based on channel
            if (campaign.channel === Channel.EMAIL && !contact.consentEmail) {
              this.logger.warn(`Contact ${contact.id} does not have email consent`);
              continue;
            }
            if (campaign.channel === Channel.SMS && !contact.consentSMS) {
              this.logger.warn(`Contact ${contact.id} does not have SMS consent`);
              continue;
            }
            if (campaign.channel === Channel.WHATSAPP && !contact.consentWA) {
              this.logger.warn(`Contact ${contact.id} does not have WhatsApp consent`);
              continue;
            }

            // Get recipient address
            const to = campaign.channel === Channel.EMAIL 
              ? contact.email 
              : contact.phone;

            if (!to) {
              this.logger.warn(`Contact ${contact.id} has no ${campaign.channel} address`);
              continue;
            }

            const applyMergeTags = (input?: string | null): string | undefined => {
              if (!input) return undefined;
              const vars: Record<string, string> = {
                firstName: contact.firstName || '',
                lastName: contact.lastName || '',
                email: contact.email || '',
                phone: contact.phone || '',
                companyName: workspace?.name || '',
              };
              let out = input;
              for (const [key, value] of Object.entries(vars)) {
                out = out.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g'), value);
              }
              return out;
            };

            // Personalize email subject + html per contact
            const personalizedSubject =
              campaign.channel === Channel.EMAIL ? applyMergeTags(campaign.subject || undefined) : campaign.subject || undefined;

            let personalizedContent: any = campaign.content as any;
            if (campaign.channel === Channel.EMAIL) {
              if (typeof personalizedContent === 'string') {
                personalizedContent = applyMergeTags(personalizedContent) || '';
              } else if (personalizedContent && typeof personalizedContent === 'object') {
                // Prefer html, keep blocks as-is (they're editor data)
                if (typeof personalizedContent.html === 'string') {
                  personalizedContent = {
                    ...personalizedContent,
                    html: applyMergeTags(personalizedContent.html) || personalizedContent.html,
                  };
                }
                if (typeof personalizedContent.text === 'string') {
                  personalizedContent = {
                    ...personalizedContent,
                    text: applyMergeTags(personalizedContent.text) || personalizedContent.text,
                  };
                }
              }
            }

            // WhatsApp sandbox guardrail: only allow sending to OTP-verified phones in TRIAL
            if (campaign.channel === Channel.WHATSAPP && waSandboxMode) {
              const toDigits = String(to).replace(/\D/g, '');
              if (!allowedPhones.has(to) && !allowedPhones.has(toDigits)) {
                this.logger.warn(
                  `WhatsApp sandbox mode: skipping contact ${contact.id} (to=${to}) - not in allowlist`,
                );
                continue;
              }
            }

            // Create message record
            const message = await tx.message.create({
              data: {
                campaignId: campaign.id,
                contactId: contact.id,
                channel: campaign.channel,
                status: MessageStatus.QUEUED,
                metadata: {
                  campaignName: campaign.name,
                  contactName: contact.firstName || contact.email || contact.phone,
                },
              },
            });

            // Prepare job data (will queue after transaction)
            const job: SendMessageJob = {
              messageId: message.id,
              workspaceId,
              campaignId: campaign.id,
              contactId: contact.id,
              channel: campaign.channel,
              to,
              subject: personalizedSubject,
              content: personalizedContent,
              metadata: {
                campaignId: campaign.id,
                campaignName: campaign.name,
                contactId: contact.id, // Pass contactId for unsubscribe token generation
              },
              ...(campaign.dltTemplateId && {
                dltTemplateId: campaign.dltTemplateId,
              }),
              // For WhatsApp, extract template information from content or use templateId
              ...(campaign.channel === Channel.WHATSAPP && {
                templateId: campaign.templateId || (campaign.content as any)?.templateId || undefined,
                templateName: (campaign.content as any)?.templateName || (campaign.content as any)?.template?.name || undefined,
                variables: (campaign.content as any)?.variables || {},
                mediaUrl: (campaign.content as any)?.mediaUrl || undefined,
              }),
            };

            messagesToQueue.push(job);
          }
        }); // End transaction

        // Queue messages after transaction commits (external to DB)
        for (const job of messagesToQueue) {
          // Debug logging for WhatsApp campaigns
          if (campaign.channel === Channel.WHATSAPP) {
            const waJobData = {
              templateId: job.templateId,
              templateName: job.templateName,
              hasVariables: !!job.variables && Object.keys(job.variables).length > 0,
              contentKeys: campaign.content ? Object.keys(campaign.content as any) : [],
            };
            this.logger.log(`WhatsApp job for campaign ${campaign.id}: ${JSON.stringify(waJobData)}`);
            
            if (!job.templateId && !job.templateName) {
              this.logger.error(`❌ WhatsApp campaign ${campaign.id} missing template! Content: ${JSON.stringify(campaign.content)}`);
            }
          }

          await this.queueMessage(job);
          queuedCount++;
        }
      }

      // Update campaign status
      await this.db.campaign.update({
        where: { id: campaignId },
        data: {
          status: 'SENDING',
        },
      });

      this.logger.log(`Queued ${queuedCount} messages for campaign ${campaignId}`);
      return queuedCount;
    } catch (error: any) {
      this.logger.error(`Failed to queue campaign messages:`, error);
      throw error;
    }
  }
}

