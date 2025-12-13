import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';
import { WebSocketService } from '@/common/websocket/websocket.service';

/**
 * SendGrid Event Webhook Handler
 * 
 * Handles webhook events from SendGrid:
 * - processed: Email accepted by SendGrid
 * - delivered: Email delivered to recipient's server
 * - open: Email opened by recipient
 * - click: Link clicked in email
 * - bounce: Email bounced (hard or soft)
 * - dropped: SendGrid dropped the email
 * - spamreport: Email marked as spam
 * - unsubscribe: Recipient unsubscribed
 * - group_unsubscribe: Unsubscribed from suppression group
 * - group_resubscribe: Resubscribed to suppression group
 */

interface SendGridEvent {
  event: string;
  email: string;
  timestamp: number;
  'smtp-id'?: string;
  sg_event_id: string;
  sg_message_id: string;
  
  // Custom args we set when sending
  messageId?: string;
  campaignId?: string;
  workspaceId?: string;
  contactId?: string;
  
  // Event-specific fields
  url?: string; // For click events
  useragent?: string; // For open/click events
  ip?: string;
  sg_machine_open?: boolean; // For open events - bot detection
  
  // Bounce/Drop/Error fields
  reason?: string;
  status?: string;
  type?: string; // 'bounce' or 'blocked'
  
  // Spam report fields
  asm_group_id?: number;
}

@Injectable()
export class SendGridWebhookService {
  private readonly logger = new Logger(SendGridWebhookService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly wsService: WebSocketService,
  ) {}

  /**
   * Main webhook handler - processes SendGrid event array
   */
  async handleWebhook(events: SendGridEvent[]): Promise<void> {
    this.logger.log(`=== Processing ${events.length} SendGrid webhook event(s) ===`);

    for (const event of events) {
      try {
        await this.processEvent(event);
      } catch (error: any) {
        this.logger.error(`Failed to process event ${event.sg_event_id}:`, error.message);
        // Continue processing other events even if one fails
      }
    }

    this.logger.log(`=== SendGrid Webhook Processing Complete ===`);
  }

  /**
   * Process a single SendGrid event
   */
  private async processEvent(event: SendGridEvent): Promise<void> {
    this.logger.log(`Processing event: ${event.event} for ${event.email}`);
    this.logger.log(`Event details: ${JSON.stringify(event, null, 2)}`);

    // Extract message ID from custom args first (most reliable)
    let messageId: string | undefined = event.messageId;
    
    // If messageId is empty string or null, try extracting from sg_message_id
    if (!messageId || messageId === '') {
      const extracted = this.extractMessageIdFromSgId(event.sg_message_id);
      messageId = extracted || undefined;
    }

    this.logger.log(`Extracted messageId: ${messageId}`);
    this.logger.log(`sg_message_id: ${event.sg_message_id}`);

    if (!messageId) {
      this.logger.warn(`No messageId found in event ${event.sg_event_id}`);
      this.logger.warn(`Available fields: ${Object.keys(event).join(', ')}`);
      
      // Try to find by campaign and email as fallback
      if (event.campaignId && event.email) {
        this.logger.log(`Attempting to find message by campaignId: ${event.campaignId} and email: ${event.email}`);
        
        const messageByEmail = await this.db.message.findFirst({
          where: {
            campaignId: event.campaignId,
            to: event.email,
          },
          orderBy: { queuedAt: 'desc' },
          include: {
            campaign: {
              select: {
                workspaceId: true,
              },
            },
          },
        });
        
        if (messageByEmail) {
          this.logger.log(`✅ Found message by campaign+email: ${messageByEmail.id}`);
          messageId = messageByEmail.id;
        } else {
          this.logger.warn(`❌ No message found for campaign ${event.campaignId} and email ${event.email}`);
          return;
        }
      } else {
        return;
      }
    }

    // Find message in database
    const dbMessage = await this.db.message.findFirst({
      where: {
        OR: [
          { id: messageId },
          { providerMsgId: event.sg_message_id },
        ],
      },
      include: {
        campaign: {
          select: {
            workspaceId: true,
          },
        },
      },
    });

    if (!dbMessage) {
      this.logger.warn(`Message not found for ID: ${messageId} or SendGrid ID: ${event.sg_message_id}`);
      
      // Show recent messages for debugging
      const recentMessages = await this.db.message.findMany({
        take: 5,
        orderBy: { queuedAt: 'desc' },
        select: {
          id: true,
          provider: true,
          providerMsgId: true,
          status: true,
          to: true,
        },
      });
      
      this.logger.warn(`Recent messages in DB:`);
      recentMessages.forEach((m: any) => {
        this.logger.warn(`  - ID: ${m.id}, Provider: ${m.provider}, ProviderMsgId: ${m.providerMsgId}, Status: ${m.status}, To: ${m.to}`);
      });
      
      return;
    }

    this.logger.log(`✅ Found message: ${dbMessage.id} (status: ${dbMessage.status})`);

    // Route to appropriate handler based on event type
    switch (event.event) {
      case 'processed':
        await this.handleProcessed(dbMessage.id, event);
        break;

      case 'delivered':
        await this.handleDelivered(dbMessage.id, event);
        break;

      case 'open':
        await this.handleOpen(dbMessage.id, event);
        break;

      case 'click':
        await this.handleClick(dbMessage.id, event);
        break;

      case 'bounce':
        await this.handleBounce(dbMessage.id, event);
        break;

      case 'dropped':
        await this.handleDropped(dbMessage.id, event);
        break;

      case 'spamreport':
        await this.handleSpamReport(dbMessage.id, event);
        break;

      case 'unsubscribe':
      case 'group_unsubscribe':
        await this.handleUnsubscribe(dbMessage.id, event);
        break;

      case 'deferred':
        await this.handleDeferred(dbMessage.id, event);
        break;

      default:
        this.logger.warn(`Unknown SendGrid event type: ${event.event}`);
    }
  }

  /**
   * Extract our messageId from SendGrid's sg_message_id
   * Format: <messageId.timestamp@sendgrid>
   */
  private extractMessageIdFromSgId(sgMessageId: string): string | null {
    try {
      // SendGrid message IDs typically look like: <messageId.timestamp@sendgrid.net>
      const match = sgMessageId.match(/<([^.]+)\./);
      return match ? match[1] : null;
    } catch {
      return null;
    }
  }

  /**
   * Processed: Email accepted by SendGrid
   */
  private async handleProcessed(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`✅ Message ${messageId} processed by SendGrid`);
    // Status is already SENT, no update needed
  }

  /**
   * Delivered: Email successfully delivered
   */
  private async handleDelivered(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`✅ Message ${messageId} delivered at ${new Date(event.timestamp * 1000).toISOString()}`);

    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.DELIVERED,
        deliveredAt: new Date(event.timestamp * 1000),
      },
    });

    // Update campaign stats
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: { delivered: { increment: 1 } },
      });
    }
  }

  /**
   * Open: Email opened by recipient
   */
  private async handleOpen(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`👁️ Message ${messageId} opened at ${new Date(event.timestamp * 1000).toISOString()}`);

    // Check if this is a bot (common in SendGrid tracking)
    const isBot = this.isBotOpen(event.useragent);

    if (isBot) {
      this.logger.log(`⚠️ Bot-detected open ignored for message ${messageId}`);
      return;
    }

    // Check if already opened
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { 
        openedAt: true, 
        campaignId: true,
        status: true,
        campaign: {
          select: {
            workspaceId: true,
          },
        },
      },
    });

    const isFirstOpen = !message?.openedAt;

    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.OPENED,
        openedAt: message?.openedAt || new Date(event.timestamp * 1000),
      },
    });

    // Create event record
    await this.db.event.create({
      data: {
        workspaceId: event.workspaceId || message?.campaign?.workspaceId || '',
        type: 'EMAIL_OPENED',
        contactId: event.contactId || '',
        campaignId: message?.campaignId || '',
        messageId,
        ipAddress: event.ip,
        userAgent: event.useragent,
        payload: {
          timestamp: event.timestamp,
          sg_event_id: event.sg_event_id,
          sg_machine_open: event.sg_machine_open,
        },
      },
    });

    // Update campaign stats (only for first open)
    if (isFirstOpen && message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: { opened: { increment: 1 } },
      });
    }
  }

  /**
   * Click: Link clicked in email
   */
  private async handleClick(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`🖱️ Message ${messageId} link clicked: ${event.url}`);

    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { 
        clickedAt: true, 
        campaignId: true,
        status: true,
        campaign: {
          select: {
            workspaceId: true,
          },
        },
      },
    });

    const isFirstClick = !message?.clickedAt;

    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.CLICKED,
        clickedAt: message?.clickedAt || new Date(event.timestamp * 1000),
      },
    });

    // Create event record
    await this.db.event.create({
      data: {
        workspaceId: event.workspaceId || message?.campaign?.workspaceId || '',
        type: 'EMAIL_CLICKED',
        contactId: event.contactId || '',
        campaignId: message?.campaignId || '',
        messageId,
        ipAddress: event.ip,
        userAgent: event.useragent,
        payload: {
          url: event.url,
          timestamp: event.timestamp,
          sg_event_id: event.sg_event_id,
        },
      },
    });

    // Update campaign stats (only for first click)
    if (isFirstClick && message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: { clicked: { increment: 1 } },
      });
    }
  }

  /**
   * Bounce: Email bounced
   */
  private async handleBounce(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`❌ Message ${messageId} bounced: ${event.reason}`);

    const bounceType = event.type === 'blocked' ? 'SOFT' : 'HARD';

    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.BOUNCED,
        failedAt: new Date(event.timestamp * 1000),
        error: JSON.stringify({
          reason: event.reason,
          status: event.status,
          type: bounceType,
        }),
      },
    });

    // Update campaign stats
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true, contactId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: { bounced: { increment: 1 } },
      });
    }

    // Mark contact as bounced if hard bounce
    if (bounceType === 'HARD' && message?.contactId) {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          emailBounced: true,
          emailBouncedAt: new Date(event.timestamp * 1000),
        },
      });

      this.logger.log(`⚠️ Contact ${message.contactId} marked as bounced`);
    }
  }

  /**
   * Dropped: SendGrid dropped the email (invalid, spam, etc.)
   */
  private async handleDropped(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`🚫 Message ${messageId} dropped: ${event.reason}`);

    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.FAILED,
        failedAt: new Date(event.timestamp * 1000),
        error: JSON.stringify({
          reason: event.reason,
          dropped: true,
        }),
      },
    });

    // Update campaign stats
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: { failed: { increment: 1 } },
      });
    }
  }

  /**
   * Spam Report: Recipient marked as spam
   */
  private async handleSpamReport(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`⚠️ Message ${messageId} marked as spam by ${event.email}`);

    await this.db.message.update({
      where: { id: messageId },
      data: {
        metadata: {
          spamReport: true,
          spamReportedAt: new Date(event.timestamp * 1000),
        },
      },
    });

    // Update campaign stats
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true, contactId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: { complained: { increment: 1 } },
      });
    }

    // Mark contact as complained & unsubscribe
    if (message?.contactId) {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          emailComplained: true,
          emailComplainedAt: new Date(event.timestamp * 1000),
          unsubscribed: true,
          unsubscribedAt: new Date(event.timestamp * 1000),
        },
      });

      this.logger.log(`⚠️ Contact ${message.contactId} marked as complained & unsubscribed`);
    }
  }

  /**
   * Unsubscribe: Recipient unsubscribed
   */
  private async handleUnsubscribe(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`🔕 Message ${messageId} unsubscribed: ${event.email}`);

    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { contactId: true },
    });

    if (message?.contactId) {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          unsubscribed: true,
          unsubscribedAt: new Date(event.timestamp * 1000),
        },
      });

      this.logger.log(`✅ Contact ${message.contactId} unsubscribed`);
    }
  }

  /**
   * Deferred: Temporary delivery failure (will retry)
   */
  private async handleDeferred(messageId: string, event: SendGridEvent): Promise<void> {
    this.logger.log(`⏱️ Message ${messageId} deferred: ${event.reason}`);
    // SendGrid will retry, so we don't update status
    // Just log for monitoring
  }

  /**
   * Check if open event is from a bot
   */
  private isBotOpen(useragent?: string): boolean {
    if (!useragent) return false;

    const botPatterns = [
      /bot/i,
      /crawler/i,
      /spider/i,
      /HeadlessChrome/i,
      /PhantomJS/i,
      /Apple Privacy Protection/i,
      /Mail Privacy Protection/i,
    ];

    return botPatterns.some(pattern => pattern.test(useragent));
  }

  /**
   * Handle inbound email (SendGrid Inbound Parse webhook)
   * This is called when someone replies to an email
   */
  async handleInboundEmail(payload: any): Promise<void> {
    try {
      this.logger.log('📧 Processing inbound email from SendGrid');
      
      // SendGrid Inbound Parse webhook format
      const from = payload.from || payload.envelope?.from || '';
      const to = payload.to || payload.envelope?.to || '';
      const subject = payload.subject || '';
      const text = payload.text || '';
      const html = payload.html || '';
      const headers = payload.headers || '';
      const messageId = payload['message-id'] || '';
      const timestamp = payload.timestamp || Date.now();
      
      // Extract In-Reply-To or References header to link to original campaign message
      const inReplyTo = this.extractHeader(headers, 'In-Reply-To') || 
                       this.extractHeader(headers, 'References') || 
                       '';
      
      this.logger.log(`Inbound email from: ${from}, to: ${to}, subject: ${subject}`);
      this.logger.log(`In-Reply-To: ${inReplyTo}`);
      
      // Find workspace and contact from the "from" email address (sender is replying)
      // "to" is our email address, "from" is the customer replying
      let workspaceId: string | null = null;
      let contact = null;
      
      // Try to find contact by email (sender's email)
      this.logger.log(`Looking for contact with email: ${from}`);
      contact = await this.db.contact.findFirst({
        where: {
          email: from,
        },
      });
      
      if (contact) {
        workspaceId = contact.workspaceId;
        this.logger.log(`✅ Found existing contact ${contact.id} for email ${from}, workspace: ${workspaceId}`);
      } else {
        this.logger.log(`❌ No contact found with email ${from}, searching for messages...`);
        // Try to find workspace from messages sent to this email (from this contact)
        const messageFromEmail = await this.db.message.findFirst({
          where: {
            channel: 'EMAIL',
            contact: {
              email: from,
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
        
        if (messageFromEmail) {
          workspaceId = messageFromEmail.campaign?.workspaceId || messageFromEmail.contact.workspaceId;
          contact = messageFromEmail.contact;
          this.logger.log(`✅ Found workspace ${workspaceId} from message from ${from}, contact: ${contact.id}`);
        } else {
          this.logger.log(`❌ No messages found sent to ${from}`);
        }
      }
      
      // If still no contact found, try to find by In-Reply-To message ID
      if (!contact && inReplyTo) {
        this.logger.log(`Trying to find contact via In-Reply-To: ${inReplyTo}`);
        const originalMessage = await this.db.message.findFirst({
          where: {
            channel: 'EMAIL',
            providerMsgId: { contains: inReplyTo.replace(/[<>]/g, '') },
          },
          include: {
            contact: true,
            campaign: {
              select: {
                workspaceId: true,
              },
            },
          },
        });
        
        if (originalMessage) {
          workspaceId = originalMessage.campaign?.workspaceId || originalMessage.contact.workspaceId;
          contact = originalMessage.contact;
          this.logger.log(`Found contact via In-Reply-To: ${contact.id}`);
        }
      }
      
      // Create contact if not found and we have workspace context
      if (!contact && workspaceId) {
        contact = await this.db.contact.create({
          data: {
            workspaceId,
            email: from,
            consentEmail: true, // User is replying, so they consent
            status: 'ACTIVE',
          },
        });
        this.logger.log(`Created new contact ${contact.id} for email ${from}`);
      } else if (!contact) {
        this.logger.warn(`Cannot create contact without workspace context for email: ${from}`);
        this.logger.warn(`No contact found, no messages found, and no In-Reply-To header. Email will be ignored.`);
        this.logger.warn(`To fix: Send a campaign email to ${from} first, or ensure In-Reply-To header is present.`);
        return;
      }
      
      this.logger.log(`Using contact: ${contact.id}, workspace: ${contact.workspaceId}`);
      
      // Find or create conversation
      const conversation = await this.findOrCreateEmailConversation(
        contact.id,
        contact.workspaceId,
        from,
        inReplyTo,
      );
      
      if (!conversation) {
        this.logger.error(`Failed to find or create conversation for contact ${contact.id}`);
        return;
      }
      
      // Store the inbound email message
      const messageContent = text || this.stripHtml(html) || subject || 'Empty email';
      
      const inboxMessage = await this.db.inboxMessage.create({
        data: {
          conversationId: conversation.id,
          direction: 'INBOUND',
          messageType: html ? 'html' : 'text',
          content: messageContent,
          providerMsgId: messageId,
          status: 'SENT',
        },
      });
      
      this.logger.log(`Inbound email stored: conversation ${conversation.id}, message ${inboxMessage.id}`);
      
      // Update conversation
      await this.db.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: new Date(timestamp * 1000),
          lastMessagePreview: messageContent.substring(0, 100),
          unreadCount: { increment: 1 },
          status: conversation.status === 'CLOSED' ? 'OPEN' : conversation.status,
        },
      });
      
      // Emit WebSocket event for real-time update
      this.wsService.emitInboxMessage(
        contact.workspaceId,
        conversation.id,
        {
          id: inboxMessage.id,
          direction: 'INBOUND',
          content: messageContent,
          createdAt: new Date(timestamp * 1000).toISOString(),
        }
      );
      
      this.logger.log(`✅ Inbound email processed successfully`);
    } catch (error: any) {
      this.logger.error(`Error handling inbound email: ${error.message}`);
      this.logger.error(`Error stack: ${error.stack}`);
      throw error;
    }
  }
  
  /**
   * Extract header value from headers string
   */
  private extractHeader(headers: string, headerName: string): string | null {
    if (!headers) return null;
    const regex = new RegExp(`${headerName}:\\s*([^\\r\\n]+)`, 'i');
    const match = headers.match(regex);
    return match ? match[1].trim() : null;
  }
  
  /**
   * Strip HTML tags from email content
   */
  private stripHtml(html: string): string {
    if (!html) return '';
    return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }
  
  /**
   * Find or create email conversation
   */
  private async findOrCreateEmailConversation(
    contactId: string,
    workspaceId: string,
    fromEmail: string,
    inReplyTo?: string,
  ): Promise<any> {
    // Try to find existing conversation
    let conversation = await this.db.conversation.findFirst({
      where: {
        contactId,
        workspaceId,
        channel: 'EMAIL',
      },
    });
    
    if (!conversation) {
      // Try to find campaign from In-Reply-To
      let campaignId: string | null = null;
      
      if (inReplyTo) {
        const originalMessage = await this.db.message.findFirst({
          where: {
            channel: 'EMAIL',
            providerMsgId: { contains: inReplyTo.replace(/[<>]/g, '') },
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
        
        if (originalMessage?.campaign && originalMessage.campaign.workspaceId === workspaceId) {
          campaignId = originalMessage.campaign.id;
          this.logger.log(`Linking email conversation to campaign ${campaignId}`);
        }
      }
      
      // If no campaign found via In-Reply-To, try to find most recent campaign message
      if (!campaignId) {
        const recentMessage = await this.db.message.findFirst({
          where: {
            contactId,
            channel: 'EMAIL',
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
        
        if (recentMessage?.campaign && recentMessage.campaign.workspaceId === workspaceId) {
          campaignId = recentMessage.campaign.id;
        }
      }
      
      // Create new conversation
      conversation = await this.db.conversation.create({
        data: {
          workspaceId,
          contactId,
          channel: 'EMAIL',
          campaignId,
          status: 'OPEN',
          tags: [],
          unreadCount: 0,
        },
      });
    }
    
    return conversation;
  }
}

