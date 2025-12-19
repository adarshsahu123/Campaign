import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { Prisma, ConversationStatus, MessageDirection, Channel } from '@viziqo/database';
import { LoggerService } from '@/common/logger/logger.service';
import { MetaProvider } from '../messaging/providers/whatsapp/meta.provider';
import { SendGridProvider } from '../messaging/providers/email/sendgrid.provider';
import { MSG91Provider } from '../messaging/providers/sms/msg91.provider';
import { WebSocketService } from '@/common/websocket/websocket.service';
import { S3StorageService } from '@/common/storage/s3-storage.service';
import axios from 'axios';

@Injectable()
export class ConversationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly metaProvider: MetaProvider,
    private readonly sendGridProvider: SendGridProvider,
    private readonly msg91Provider: MSG91Provider,
    private readonly wsService: WebSocketService,
    private readonly s3Storage: S3StorageService,
  ) {
    this.logger.setContext('ConversationsService');
  }

  /**
   * Get all conversations for a workspace
   */
  async findAll(workspaceId: string, options?: {
    page?: number;
    limit?: number;
    status?: ConversationStatus;
    channel?: string;
    search?: string;
  }): Promise<{
    data: any[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const page = options?.page || 1;
    const limit = options?.limit || 25;
    const skip = (page - 1) * limit;

    const where: Prisma.ConversationWhereInput = {
      workspaceId,
      ...(options?.status && { status: options.status }),
      ...(options?.channel && { channel: options.channel as any }),
      ...(options?.search && {
        OR: [
          { contact: { firstName: { contains: options.search, mode: 'insensitive' } } },
          { contact: { lastName: { contains: options.search, mode: 'insensitive' } } },
          { contact: { phone: { contains: options.search } } },
          { contact: { email: { contains: options.search, mode: 'insensitive' } } },
          { lastMessagePreview: { contains: options.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [conversations, total] = await Promise.all([
      this.db.conversation.findMany({
        where,
        include: {
          contact: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
            },
          },
          campaign: {
            select: {
              id: true,
              name: true,
              subject: true,
              channel: true,
            },
          },
          inboxMessages: {
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { lastMessageAt: 'desc' },
        skip,
        take: limit,
      }),
      this.db.conversation.count({ where }),
    ]);

    return {
      data: conversations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get a single conversation with all messages
   */
  async findOne(id: string, workspaceId: string): Promise<any> {
    const conversation = await this.db.conversation.findFirst({
      where: { id, workspaceId },
      include: {
        contact: true,
        campaign: {
          select: {
            id: true,
            name: true,
            subject: true,
            channel: true,
            content: true,
            sentAt: true,
          },
        },
        inboxMessages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // Mark messages as read
    await this.db.conversation.update({
      where: { id },
      data: { unreadCount: 0 },
    });

    // If conversation is linked to a campaign, fetch the original message sent to this contact
    let campaignMessage = null;
    if (conversation.campaignId) {
      campaignMessage = await this.db.message.findFirst({
        where: {
          campaignId: conversation.campaignId,
          contactId: conversation.contactId,
          channel: conversation.channel,
        },
        select: {
          id: true,
          status: true,
          sentAt: true,
          deliveredAt: true,
          metadata: true,
        },
        orderBy: {
          sentAt: 'desc',
        },
      });
    }

    // Count total campaign messages sent to this contact (across all campaigns)
    const totalCampaignMessages = await this.db.message.count({
      where: {
        contactId: conversation.contactId,
        channel: conversation.channel,
        status: {
          in: ['SENT', 'DELIVERED'],
        },
      },
    });

    // Get all campaign messages sent to this contact (for history)
    const allCampaignMessages = await this.db.message.findMany({
      where: {
        contactId: conversation.contactId,
        channel: conversation.channel,
        status: {
          in: ['SENT', 'DELIVERED'],
        },
      },
      include: {
        campaign: {
          select: {
            id: true,
            name: true,
            subject: true,
            sentAt: true,
          },
        },
      },
      orderBy: {
        sentAt: 'desc',
      },
      take: 10, // Limit to last 10 for performance
    });

    return {
      ...conversation,
      campaignMessage, // Include the original campaign message
      totalCampaignMessages, // Total count of campaign messages sent
      allCampaignMessages, // List of recent campaign messages
    };
  }

  /**
   * Send a reply message
   */
  async sendReply(
    conversationId: string,
    workspaceId: string,
    userId: string,
    content: string,
    mediaUrl?: string,
    attachmentIds?: string[],
  ): Promise<any> {
    const conversation = await this.db.conversation.findFirst({
      where: { id: conversationId, workspaceId },
      include: { contact: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // Handle different channels
    let result: any;
    
    if (conversation.channel === 'WHATSAPP') {
      if (!conversation.contact.phone) {
        throw new BadRequestException('Contact phone number is required');
      }
      
      // Send session message via Meta provider
      result = await this.metaProvider.sendSessionMessage(
        conversation.contact.phone,
        content,
        mediaUrl,
      );
    } else if (conversation.channel === 'EMAIL') {
      if (!conversation.contact.email) {
        throw new BadRequestException('Contact email address is required');
      }
      
      // Get the original campaign to use as reply context
      const campaign = conversation.campaignId
        ? await this.db.campaign.findUnique({
            where: { id: conversation.campaignId },
            select: { subject: true },
          })
        : null;
      
      // Build reply subject (Re: original subject)
      const replySubject = campaign?.subject 
        ? `Re: ${campaign.subject.replace(/^Re:\s*/i, '')}`
        : 'Re: Your message';
      
      // Get the original message for In-Reply-To header
      const originalMessage = conversation.campaignId
        ? await this.db.message.findFirst({
            where: {
              campaignId: conversation.campaignId,
              contactId: conversation.contactId,
              channel: 'EMAIL',
            },
            orderBy: { sentAt: 'desc' },
          })
        : null;
      
      // Format email content as HTML
      const emailContent = {
        html: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <p>${content.replace(/\n/g, '<br>')}</p>
        </div>`,
        text: content,
      };

      // Fetch and prepare attachments if provided
      let attachments: any[] = [];
      if (attachmentIds && attachmentIds.length > 0) {
        const attachmentRecords = await this.db.attachment.findMany({
          where: {
            id: { in: attachmentIds },
            workspaceId,
          },
        });

        // Download files from S3 and convert to base64 for SendGrid
        for (const attachment of attachmentRecords) {
          try {
            const presignedUrl = await this.s3Storage.getPresignedUrl(attachment.filename, 3600);
            const response = await axios.get(presignedUrl, { responseType: 'arraybuffer' });
            const base64Content = Buffer.from(response.data).toString('base64');

            attachments.push({
              content: base64Content,
              filename: attachment.originalName,
              type: attachment.mimeType,
              disposition: 'attachment',
            });
          } catch (error: any) {
            this.logger.error(`Failed to fetch attachment ${attachment.id}: ${error.message}`);
          }
        }
      }
      
      // Send email reply via SendGrid
      result = await this.sendGridProvider.send({
        to: conversation.contact.email,
        subject: replySubject,
        content: emailContent,
        attachments: attachments.length > 0 ? attachments : undefined,
        metadata: {
          conversationId: conversation.id,
          workspaceId: conversation.workspaceId,
          contactId: conversation.contactId,
          inReplyTo: originalMessage?.providerMsgId ? `<${originalMessage.providerMsgId}>` : undefined,
          references: originalMessage?.providerMsgId ? `<${originalMessage.providerMsgId}>` : undefined,
        },
      });
    } else {
      throw new BadRequestException(`Replies for ${conversation.channel} channel are not yet supported`);
    }

    if (!result.success) {
      throw new BadRequestException(result.error || 'Failed to send message');
    }

    // Store the outgoing message
    const inboxMessage = await this.db.inboxMessage.create({
      data: {
        conversationId: conversation.id,
        direction: 'OUTBOUND',
        messageType: mediaUrl ? 'media' : 'text',
        content: content,
        mediaUrl: mediaUrl,
        providerMsgId: result.providerMessageId,
        status: 'SENT',
        sentBy: userId,
      },
    });

    // Link attachments to the message if provided
    if (attachmentIds && attachmentIds.length > 0) {
      await this.db.attachment.updateMany({
        where: {
          id: { in: attachmentIds },
          workspaceId,
        },
        data: {
          inboxMessageId: inboxMessage.id,
        },
      });
    }

    // Update conversation
    await this.db.conversation.update({
      where: { id: conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: content.substring(0, 100),
        status: conversation.status === 'CLOSED' ? 'OPEN' : conversation.status,
      },
    });

    this.logger.log(`Reply sent: conversation ${conversationId}, message ${inboxMessage.id}`);

    // Emit WebSocket event for real-time update
    this.wsService.emitMessageSent(
      conversation.workspaceId,
      conversationId,
      {
        id: inboxMessage.id,
        direction: 'OUTBOUND',
        content: content,
        mediaUrl: mediaUrl,
        createdAt: inboxMessage.createdAt.toISOString(),
      }
    );

    return inboxMessage;
  }

  /**
   * Update conversation status
   */
  async updateStatus(
    id: string,
    workspaceId: string,
    status: ConversationStatus,
  ): Promise<any> {
    const conversation = await this.db.conversation.findFirst({
      where: { id, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return this.db.conversation.update({
      where: { id },
      data: { status },
    });
  }

  /**
   * Assign conversation to a user
   */
  async assignConversation(
    id: string,
    workspaceId: string,
    assignedTo: string | null,
  ): Promise<any> {
    const conversation = await this.db.conversation.findFirst({
      where: { id, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const updated = await this.db.conversation.update({
      where: { id },
      data: { assignedTo },
    });

    // Emit WebSocket event
    this.wsService.emitConversationAssigned(workspaceId, id, assignedTo);

    return updated;
  }

  /**
   * Send a message via any channel (not just the conversation's channel)
   */
  async sendMessageViaChannel(
    conversationId: string,
    workspaceId: string,
    userId: string,
    channel: Channel,
    content: string,
    mediaUrl?: string,
  ): Promise<any> {
    const conversation = await this.db.conversation.findFirst({
      where: { id: conversationId, workspaceId },
      include: { contact: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    let result: any;
    let inboxMessage: any;

    // Send via the specified channel
    if (channel === 'WHATSAPP') {
      if (!conversation.contact.phone) {
        throw new BadRequestException('Contact phone number is required for WhatsApp');
      }
      
      result = await this.metaProvider.sendSessionMessage(
        conversation.contact.phone,
        content,
        mediaUrl,
      );

      if (!result.success) {
        throw new BadRequestException(result.error || 'Failed to send WhatsApp message');
      }

      // Create or find WhatsApp conversation
      let waConversation = await this.db.conversation.findFirst({
        where: {
          workspaceId,
          contactId: conversation.contactId,
          channel: 'WHATSAPP',
        },
      });

      if (!waConversation) {
        waConversation = await this.db.conversation.create({
          data: {
            workspaceId,
            contactId: conversation.contactId,
            channel: 'WHATSAPP',
            campaignId: conversation.campaignId,
          },
        });
      }

      inboxMessage = await this.db.inboxMessage.create({
        data: {
          conversationId: waConversation.id,
          direction: 'OUTBOUND',
          messageType: mediaUrl ? 'media' : 'text',
          content: content,
          mediaUrl: mediaUrl,
          providerMsgId: result.providerMessageId,
          status: 'SENT',
          sentBy: userId,
        },
      });

      // Update conversation
      await this.db.conversation.update({
        where: { id: waConversation.id },
        data: {
          lastMessageAt: new Date(),
          lastMessagePreview: content.substring(0, 100),
          status: waConversation.status === 'CLOSED' ? 'OPEN' : waConversation.status,
        },
      });

      this.wsService.emitMessageSent(workspaceId, waConversation.id, {
        id: inboxMessage.id,
        direction: 'OUTBOUND',
        content: content,
        mediaUrl: mediaUrl,
        createdAt: inboxMessage.createdAt.toISOString(),
      });

    } else if (channel === 'SMS') {
      if (!conversation.contact.phone) {
        throw new BadRequestException('Contact phone number is required for SMS');
      }

      result = await this.msg91Provider.send({
        to: conversation.contact.phone,
        content: content,
        metadata: {
          conversationId: conversation.id,
          workspaceId: conversation.workspaceId,
          contactId: conversation.contactId,
        },
      });

      if (!result.success) {
        throw new BadRequestException(result.error || 'Failed to send SMS');
      }

      // Create or find SMS conversation
      let smsConversation = await this.db.conversation.findFirst({
        where: {
          workspaceId,
          contactId: conversation.contactId,
          channel: 'SMS',
        },
      });

      if (!smsConversation) {
        smsConversation = await this.db.conversation.create({
          data: {
            workspaceId,
            contactId: conversation.contactId,
            channel: 'SMS',
            campaignId: conversation.campaignId,
          },
        });
      }

      inboxMessage = await this.db.inboxMessage.create({
        data: {
          conversationId: smsConversation.id,
          direction: 'OUTBOUND',
          messageType: 'text',
          content: content,
          providerMsgId: result.providerMessageId,
          status: 'SENT',
          sentBy: userId,
        },
      });

      // Update conversation
      await this.db.conversation.update({
        where: { id: smsConversation.id },
        data: {
          lastMessageAt: new Date(),
          lastMessagePreview: content.substring(0, 100),
          status: smsConversation.status === 'CLOSED' ? 'OPEN' : smsConversation.status,
        },
      });

      this.wsService.emitMessageSent(workspaceId, smsConversation.id, {
        id: inboxMessage.id,
        direction: 'OUTBOUND',
        content: content,
        createdAt: inboxMessage.createdAt.toISOString(),
      });

    } else if (channel === 'EMAIL') {
      if (!conversation.contact.email) {
        throw new BadRequestException('Contact email address is required for Email');
      }

      const emailContent = {
        html: `<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <p>${content.replace(/\n/g, '<br>')}</p>
        </div>`,
        text: content,
      };

      result = await this.sendGridProvider.send({
        to: conversation.contact.email,
        subject: 'Message from VIZIQO',
        content: emailContent,
        metadata: {
          conversationId: conversation.id,
          workspaceId: conversation.workspaceId,
          contactId: conversation.contactId,
        },
      });

      if (!result.success) {
        throw new BadRequestException(result.error || 'Failed to send email');
      }

      // Create or find Email conversation
      let emailConversation = await this.db.conversation.findFirst({
        where: {
          workspaceId,
          contactId: conversation.contactId,
          channel: 'EMAIL',
        },
      });

      if (!emailConversation) {
        emailConversation = await this.db.conversation.create({
          data: {
            workspaceId,
            contactId: conversation.contactId,
            channel: 'EMAIL',
            campaignId: conversation.campaignId,
          },
        });
      }

      inboxMessage = await this.db.inboxMessage.create({
        data: {
          conversationId: emailConversation.id,
          direction: 'OUTBOUND',
          messageType: 'text',
          content: content,
          providerMsgId: result.providerMessageId,
          status: 'SENT',
          sentBy: userId,
        },
      });

      // Update conversation
      await this.db.conversation.update({
        where: { id: emailConversation.id },
        data: {
          lastMessageAt: new Date(),
          lastMessagePreview: content.substring(0, 100),
          status: emailConversation.status === 'CLOSED' ? 'OPEN' : emailConversation.status,
        },
      });

      this.wsService.emitMessageSent(workspaceId, emailConversation.id, {
        id: inboxMessage.id,
        direction: 'OUTBOUND',
        content: content,
        createdAt: inboxMessage.createdAt.toISOString(),
      });

    } else {
      throw new BadRequestException(`Channel ${channel} is not supported`);
    }

    this.logger.log(`Message sent via ${channel}: conversation ${conversationId}, message ${inboxMessage.id}`);

    return inboxMessage;
  }
}

