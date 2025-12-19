import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus, AutomationTrigger } from '@viziqo/database';
import { WebSocketService } from '@/common/websocket/websocket.service';
import { AutomationTriggerService } from '@/modules/automation/automation-trigger.service';

/**
 * Meta WhatsApp Webhook Service
 * Handles webhooks from Meta's WhatsApp Business API
 * 
 * Webhook format: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks
 */
@Injectable()
export class MetaWebhookService {
  private readonly logger = new Logger(MetaWebhookService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly wsService: WebSocketService,
    @Inject(forwardRef(() => AutomationTriggerService))
    private readonly automationTriggerService: AutomationTriggerService,
  ) {}

  /**
   * Handle Meta webhook payload
   * Meta sends webhooks in a specific format with 'entry' array
   */
  async handleWebhook(payload: any): Promise<void> {
    try {
      // Meta webhook format: { object: 'whatsapp_business_account', entry: [...] }
      if (payload.object !== 'whatsapp_business_account') {
        this.logger.warn('Received non-WhatsApp webhook:', payload.object);
        return;
      }

      if (!payload.entry || !Array.isArray(payload.entry)) {
        this.logger.warn('Invalid webhook format: missing entry array');
        return;
      }

      this.logger.debug(`Processing webhook with ${payload.entry.length} entry/entries`);

      // Process each entry
      for (const entry of payload.entry) {
        if (!entry.changes || !Array.isArray(entry.changes)) {
          this.logger.debug(`Entry ${entry.id || 'unknown'} has no changes array`);
          continue;
        }

        this.logger.debug(`Processing ${entry.changes.length} change(s) in entry ${entry.id || 'unknown'}`);

        for (const change of entry.changes) {
          // Log the field name to see what type of webhook this is
          if (change.field) {
            this.logger.debug(`Processing change with field: ${change.field}`);
          }
          
          if (change.value) {
            await this.processChange(change.value);
          } else {
            this.logger.debug(`Change has no value property`);
          }
        }
      }
    } catch (error: any) {
      this.logger.error('Error handling Meta webhook:', error);
      // Don't throw - we don't want to fail the webhook
    }
  }

  /**
   * Process a change from Meta webhook
   * 
   * Note: Status updates (sent, delivered, read, failed) come as part of the 'messages' 
   * webhook subscription, not a separate field. They appear in the 'statuses' array.
   */
  private async processChange(value: any): Promise<void> {
    // Log the full value structure for debugging
    this.logger.debug(`Processing webhook change. Has statuses: ${!!value.statuses}, Has messages: ${!!value.messages}`);
    
    // Check for status updates (message delivery, read, etc.)
    // These come automatically with the 'messages' subscription
    if (value.statuses && Array.isArray(value.statuses)) {
      this.logger.log(`📊 Received ${value.statuses.length} status update(s)`);
      for (const status of value.statuses) {
        this.logger.debug(`Status update: ${JSON.stringify({ id: status.id, status: status.status, recipient: status.recipient_id })}`);
        await this.handleStatusUpdate(status);
      }
    } else {
      this.logger.debug(`No statuses array found in webhook. Available keys: ${Object.keys(value).join(', ')}`);
    }

    // Check for incoming messages
    if (value.messages && Array.isArray(value.messages)) {
      this.logger.log(`📨 Received ${value.messages.length} incoming message(s)`);
      for (const message of value.messages) {
        await this.handleIncomingMessage(message, value);
      }
    }
  }

  /**
   * Handle status updates (sent, delivered, read, failed)
   */
  private async handleStatusUpdate(status: any): Promise<void> {
    try {
      const messageId = status.id;
      const statusType = status.status; // 'sent', 'delivered', 'read', 'failed'
      const timestamp = status.timestamp ? parseInt(status.timestamp) : Date.now();

      this.logger.log(`📊 Processing status update: ${statusType} for Meta message ID: ${messageId}`);

      // Find message in database by provider message ID
      const dbMessage = await this.db.message.findFirst({
        where: {
          providerMsgId: messageId,
        },
        include: {
          campaign: {
            select: {
              id: true,
              workspaceId: true,
            },
          },
        },
      });

      if (!dbMessage) {
        this.logger.warn(`⚠️ Message not found for Meta message ID: ${messageId}. This might be a message sent outside the platform.`);
        // Log all recent messages with providerMsgId for debugging
        const recentMessages = await this.db.message.findMany({
          where: {
            provider: 'meta',
            queuedAt: {
              gte: new Date(Date.now() - 5 * 60 * 1000), // Last 5 minutes
            },
          },
          select: {
            id: true,
            providerMsgId: true,
            status: true,
            sentAt: true,
          },
          take: 10,
          orderBy: { sentAt: 'desc' },
        });
        this.logger.debug(`Recent Meta messages with providerMsgId: ${JSON.stringify(recentMessages.map((m: { id: string; providerMsgId: string | null; status: string }) => ({ id: m.id, providerMsgId: m.providerMsgId, status: m.status })))}`);
        return;
      }

      this.logger.log(`✅ Found message ${dbMessage.id} for status update: ${statusType}`);

      // Update message status based on Meta status
      switch (statusType) {
        case 'sent':
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              status: MessageStatus.SENT,
              sentAt: new Date(timestamp * 1000),
            },
          });
          this.logger.log(`Meta WhatsApp ${dbMessage.id} sent`);
          break;

        case 'delivered':
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              status: MessageStatus.DELIVERED,
              deliveredAt: new Date(timestamp * 1000),
            },
          });
          this.logger.log(`Meta WhatsApp ${dbMessage.id} delivered`);
          
          // Update campaign delivered count
          if (dbMessage.campaignId) {
            // Count all delivered messages for this campaign
            const deliveredCount = await this.db.message.count({
              where: {
                campaignId: dbMessage.campaignId,
                OR: [
                  { status: MessageStatus.DELIVERED },
                  { deliveredAt: { not: null } },
                ],
              },
            });
            
            // Update campaign's delivered count
            await this.db.campaign.update({
              where: { id: dbMessage.campaignId },
              data: { delivered: deliveredCount },
            });
            
            this.logger.log(`Updated campaign ${dbMessage.campaignId} delivered count to ${deliveredCount}`);
          }
          
          // Emit WebSocket event to update UI in real-time
          if (dbMessage.campaign?.workspaceId) {
            this.wsService.emitMessageDelivered(
              dbMessage.campaign.workspaceId,
              dbMessage.id,
              dbMessage.campaignId || undefined,
            );
            
            // Also emit campaign status update to refresh the UI
            if (dbMessage.campaignId) {
              this.wsService.emitCampaignStatusUpdate(
                dbMessage.campaign.workspaceId,
                dbMessage.campaignId,
                'DELIVERED',
              );
            }
          }
          break;

        case 'read':
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              metadata: {
                readAt: new Date(timestamp * 1000),
              },
            },
          });
          this.logger.log(`Meta WhatsApp ${dbMessage.id} read`);
          
          // Emit WebSocket event
          if (dbMessage.campaign?.workspaceId) {
            this.wsService.emitMessageRead(
              dbMessage.campaign.workspaceId,
              dbMessage.id,
              dbMessage.campaignId || undefined,
            );
          }
          break;

        case 'failed':
          const errorCode = status.errors?.[0]?.code;
          const errorMessage = status.errors?.[0]?.message || 'Message failed';
          
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              status: MessageStatus.FAILED,
              errorMessage: `${errorCode}: ${errorMessage}`,
            },
          });
          this.logger.error(`Meta WhatsApp ${dbMessage.id} failed: ${errorMessage}`);
          break;
      }
    } catch (error: any) {
      this.logger.error('Error handling Meta status update:', error);
    }
  }

  /**
   * Handle incoming messages (replies from users)
   */
  private async handleIncomingMessage(message: any, value: any): Promise<void> {
    try {
      // Skip if this is an outgoing message (from us)
      if (message.from === value.metadata?.phone_number_id) {
        return;
      }

      const senderPhone = message.from;
      const recipientPhone = value.metadata?.display_phone_number || value.metadata?.phone_number_id;
      const messageText = message.text?.body || '';
      const messageType = message.type; // 'text', 'image', 'video', 'audio', 'document', etc.
      const mediaUrl = message[messageType]?.id 
        ? `https://graph.facebook.com/v21.0/${message[messageType].id}`
        : null;
      const providerMsgId = message.id;
      const timestamp = message.timestamp ? parseInt(message.timestamp) : Date.now();

      // Find or create contact
      // Strategy: First find existing contact via messages (most reliable since campaigns create messages)
      // Then fall back to direct phone lookup, then create new if needed
      
      let workspaceId: string | null = null;
      let contact = null;
      
      // Normalize phone number for lookup
      const cleanPhone = senderPhone.replace(/\D/g, '');
      const normalizedPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
      const phoneVariations = [
        normalizedPhone,
        `+${normalizedPhone}`,
        senderPhone,
        `+${senderPhone}`,
        cleanPhone,
        `91${cleanPhone.replace(/^91/, '')}`,
      ];
      
      // FIRST: Try to find contact via messages (most reliable - campaigns create messages)
      // This ensures we find the contact that was actually used in the campaign
      const messageWithContact = await this.db.message.findFirst({
        where: {
          channel: 'WHATSAPP',
          provider: 'meta',
          contact: {
            OR: phoneVariations.map(phoneVar => ({ phone: phoneVar })),
          },
        },
        include: {
          contact: true,
          campaign: {
            select: {
              workspaceId: true,
            },
          },
        },
        orderBy: {
          sentAt: 'desc',
        },
      });

      if (messageWithContact?.contact) {
        contact = messageWithContact.contact;
        workspaceId = messageWithContact.campaign?.workspaceId || contact.workspaceId;
        this.logger.log(`✅ Found existing contact ${contact.id} via message lookup for phone ${senderPhone} (workspace: ${workspaceId})`);
      }
      
      // SECOND: If not found via messages, try direct contact lookup
      if (!contact) {
        contact = await this.db.contact.findFirst({
          where: {
            OR: phoneVariations.map(phoneVar => ({ phone: phoneVar })),
          },
        });
        
        if (contact) {
          workspaceId = contact.workspaceId;
          this.logger.log(`Found existing contact ${contact.id} via direct lookup for phone ${senderPhone}`);
        }
      }
      
      // THIRD: If still not found, create new contact (only if we have workspace context)
      if (!contact) {
        // Try to get workspace from any recent message to this phone
        if (!workspaceId) {
          const anyMessage = await this.db.message.findFirst({
            where: {
              channel: 'WHATSAPP',
              provider: 'meta',
            },
            include: {
              campaign: {
                select: {
                  workspaceId: true,
                },
              },
            },
            orderBy: {
              sentAt: 'desc',
            },
            take: 1,
          });
          workspaceId = anyMessage?.campaign?.workspaceId || null;
        }
        
        if (workspaceId) {
          contact = await this.findOrCreateContact(senderPhone, value.metadata?.phone_number_id, workspaceId);
        } else {
          this.logger.warn(`⚠️ Cannot create contact for ${senderPhone} - no workspace context found`);
          return;
        }
      }

      if (!contact) {
        this.logger.error(`Failed to find or create contact for incoming message from ${senderPhone}. Workspace: ${workspaceId || 'unknown'}`);
        return;
      }

      // Find or create conversation (with campaign link)
      const conversation = await this.findOrCreateConversation(contact.id, contact.workspaceId, senderPhone);

      if (!conversation) {
        this.logger.error(`Failed to find or create conversation for contact ${contact.id}`);
        return;
      }

      // Ensure content is not empty (required field)
      const messageContent = messageText?.trim() || (mediaUrl ? 'Media' : '') || 'Empty message';
      
      // Store the incoming message
      try {
        const inboxMessage = await this.db.inboxMessage.create({
          data: {
            conversationId: conversation.id,
            direction: 'INBOUND',
            messageType: messageType || 'text',
            content: messageContent,
            ...(mediaUrl && { mediaUrl }),
            ...(providerMsgId && { providerMsgId }),
            status: 'SENT',
          },
        });
        
        this.logger.log(`Incoming Meta WhatsApp message stored: conversation ${conversation.id}, contact ${contact.id}, message ${inboxMessage.id}`);
        
        // Update conversation
        await this.db.conversation.update({
          where: { id: conversation.id },
          data: {
            lastMessageAt: new Date(timestamp * 1000),
            lastMessagePreview: (messageText || 'Media').substring(0, 100),
            unreadCount: { increment: 1 },
            status: conversation.status === 'CLOSED' ? 'OPEN' : conversation.status,
          },
        });

        // Trigger WA_REPLIED automations
        try {
          await this.triggerWaRepliedAutomations(contact.id, contact.workspaceId, {
            messageText,
            messageType,
            mediaUrl,
            conversationId: conversation.id,
          });
        } catch (error: any) {
          this.logger.warn(`Failed to trigger WA_REPLIED automations: ${error.message}`);
          // Don't fail the webhook if automation trigger fails
        }

        // Emit WebSocket event for real-time update
        this.wsService.emitInboxMessage(
          contact.workspaceId,
          conversation.id,
          {
            id: inboxMessage.id,
            direction: 'INBOUND',
            content: messageText || '',
            mediaUrl: mediaUrl,
            createdAt: new Date(timestamp * 1000).toISOString(),
          }
        );
      } catch (error: any) {
        this.logger.error(`Failed to create inbox message: ${error.message}`);
        this.logger.error(`Prisma error details: ${JSON.stringify({
          code: error.code,
          meta: error.meta,
          message: error.message,
        })}`);
        this.logger.error(`Data being inserted: ${JSON.stringify({
          conversationId: conversation?.id,
          direction: 'INBOUND',
          messageType: messageType || 'text',
          content: messageContent?.substring(0, 50),
          contentLength: messageContent?.length,
          hasMediaUrl: !!mediaUrl,
          hasProviderMsgId: !!providerMsgId,
          status: 'SENT',
        })}`);
        // Don't throw - we don't want to fail the webhook
        return;
      }
    } catch (error: any) {
      this.logger.error(`Error handling incoming Meta message: ${error.message}`);
      this.logger.error(`Error stack: ${error.stack}`);
      if (error.code) {
        this.logger.error(`Prisma error code: ${error.code}, meta: ${JSON.stringify(error.meta)}`);
      }
      // Don't throw - we don't want to fail the webhook
    }
  }

  /**
   * Find or create contact from phone number
   * Tries multiple phone number formats to find existing contact first
   */
  private async findOrCreateContact(phone: string, workspacePhoneNumberId?: string, workspaceId?: string | null): Promise<any> {
    // Normalize phone number - try multiple formats
    const cleanPhone = phone.replace(/\D/g, '');
    const normalizedPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
    
    // Try multiple phone number formats to find existing contact
    const phoneVariations = [
      normalizedPhone,           // 918889991993
      `+${normalizedPhone}`,      // +918889991993
      phone,                      // Original format
      `+${phone}`,               // +original
      cleanPhone,                 // Without country code
      `91${cleanPhone.replace(/^91/, '')}`, // Ensure 91 prefix
    ];

    // First, try to find existing contact by phone (across all workspaces)
    let contact = await this.db.contact.findFirst({
      where: {
        OR: phoneVariations.map(phoneVar => ({
          phone: phoneVar,
        })),
      },
    });

    // If not found by phone, try to find by messages sent to this phone number
    // This handles cases where contact exists but phone format differs
    if (!contact && workspaceId) {
      const messageWithContact = await this.db.message.findFirst({
        where: {
          channel: 'WHATSAPP',
          provider: 'meta',
          metadata: {
            path: ['to'],
            equals: phone,
          },
        },
        include: {
          contact: true,
          campaign: {
            select: {
              workspaceId: true,
            },
          },
        },
        orderBy: {
          sentAt: 'desc',
        },
      });

      // If found a message and it belongs to the same workspace, use that contact
      if (messageWithContact?.contact && messageWithContact.campaign?.workspaceId === workspaceId) {
        contact = messageWithContact.contact;
        this.logger.log(`Found existing contact ${contact.id} via message lookup for phone ${phone}`);
      }
    }

    // If still not found and we have workspace context, create new contact
    if (!contact && workspaceId) {
      try {
        contact = await this.db.contact.create({
          data: {
            workspaceId,
            phone: normalizedPhone, // Use normalized format
            consentWA: true, // User is messaging us, so they consent to WhatsApp
            status: 'ACTIVE',
          },
        });
        this.logger.log(`Created new contact ${contact.id} for phone ${normalizedPhone} in workspace ${workspaceId}`);
      } catch (error: any) {
        // If creation fails due to duplicate, try to find it again
        if (error.code === 'P2002') {
          contact = await this.db.contact.findFirst({
            where: {
              phone: normalizedPhone,
              workspaceId,
            },
          });
          if (contact) {
            this.logger.log(`Found existing contact ${contact.id} after duplicate error for phone ${normalizedPhone}`);
          }
        }
        if (!contact) {
          this.logger.error(`Failed to create contact for phone ${normalizedPhone}:`, error);
          return null;
        }
      }
    } else if (!contact) {
      // For incoming messages, we need a workspace context
      // If we can't find workspace from existing messages, we can't create the contact
      this.logger.warn(`Cannot create contact without workspace context for phone: ${normalizedPhone}`);
      return null;
    }

    return contact;
  }

  /**
   * Find or create conversation (WhatsApp Business API style)
   * Links to the most recent campaign message sent to this contact
   */
  private async findOrCreateConversation(contactId: string, workspaceId: string, phoneNumber?: string): Promise<any> {
    // Try to find existing conversation
    let conversation = await this.db.conversation.findFirst({
      where: {
        contactId,
        workspaceId,
        channel: 'WHATSAPP',
      },
    });

    if (!conversation) {
      // Find the most recent campaign message sent to this contact
      // This links the conversation to the campaign that likely triggered the reply
      let campaignId: string | null = null;
      
      if (phoneNumber) {
        const recentCampaignMessage = await this.db.message.findFirst({
          where: {
            contactId,
            channel: 'WHATSAPP',
            provider: 'meta',
            status: {
              in: ['SENT', 'DELIVERED'],
            },
          },
          include: {
            campaign: {
              select: {
                id: true,
                workspaceId: true,
              },
            },
          },
          orderBy: {
            sentAt: 'desc',
          },
        });

        // Only link if campaign belongs to same workspace
        if (recentCampaignMessage?.campaign && recentCampaignMessage.campaign.workspaceId === workspaceId) {
          campaignId = recentCampaignMessage.campaign.id;
          this.logger.log(`Linking conversation to campaign ${campaignId} for contact ${contactId}`);
        }
      }

      // Create new conversation with campaign link (if found)
      conversation = await this.db.conversation.create({
        data: {
          workspaceId,
          contactId,
          channel: 'WHATSAPP',
          campaignId,
          status: 'OPEN',
          tags: [],
          unreadCount: 0,
        },
      });
    } else if (!conversation.campaignId && phoneNumber) {
      // If conversation exists but no campaign linked, try to link it
      const recentCampaignMessage = await this.db.message.findFirst({
        where: {
          contactId,
          channel: 'WHATSAPP',
          provider: 'meta',
          status: {
            in: ['SENT', 'DELIVERED'],
          },
        },
        include: {
          campaign: {
            select: {
              id: true,
              workspaceId: true,
            },
          },
        },
        orderBy: {
          sentAt: 'desc',
        },
      });

      if (recentCampaignMessage?.campaign && recentCampaignMessage.campaign.workspaceId === workspaceId) {
        conversation = await this.db.conversation.update({
          where: { id: conversation.id },
          data: { campaignId: recentCampaignMessage.campaign.id },
        });
        this.logger.log(`Linked existing conversation ${conversation.id} to campaign ${recentCampaignMessage.campaign.id}`);
      }
    }

    return conversation;
  }

  /**
   * Trigger WA_REPLIED automations when a contact replies to WhatsApp
   */
  private async triggerWaRepliedAutomations(
    contactId: string,
    workspaceId: string,
    context: {
      messageText?: string;
      messageType?: string;
      mediaUrl?: string | null;
      conversationId: string;
    },
  ) {
    try {
      // Find all active automations with WA_REPLIED trigger
      const automations = await this.db.automation.findMany({
        where: {
          workspaceId,
          triggerType: AutomationTrigger.WA_REPLIED,
          status: 'ACTIVE',
        },
      });

      if (automations.length === 0) {
        return;
      }

      this.logger.log(
        `Triggering ${automations.length} WA_REPLIED automation(s) for contact ${contactId}`,
      );

      // Trigger each automation
      for (const automation of automations) {
        try {
          await this.automationTriggerService.triggerManually(automation.id, contactId, {
            event: 'wa.replied',
            messageText: context.messageText,
            messageType: context.messageType,
            mediaUrl: context.mediaUrl,
            conversationId: context.conversationId,
          });
        } catch (error: any) {
          this.logger.error(
            `Failed to trigger WA_REPLIED automation ${automation.id} for contact ${contactId}: ${error.message}`,
          );
        }
      }
    } catch (error: any) {
      this.logger.error(`Error triggering WA_REPLIED automations: ${error.message}`);
      // Don't throw - we don't want to fail the webhook
    }
  }
}

