import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { DuplicateCampaignDto } from './dto/duplicate-campaign.dto';
import { ResendCampaignDto, ResendFilter } from './dto/resend-campaign.dto';
import { SendTestEmailDto } from './dto/send-test-email.dto';
import { ValidateEmailDto } from './dto/validate-email.dto';
import { Prisma, Channel, MessageStatus, Contact, Message } from '@viziqo/database';
import { MessageOrchestratorService } from '../messaging/services/message-orchestrator.service';
import { SESProvider } from '../messaging/providers/email/ses.provider';
import { EmailValidationService, EmailValidationResult } from './services/email-validation.service';
import { generateEmailHtml, EmailBlock } from '@viziqo/shared';
import { WebSocketService } from '@/common/websocket/websocket.service';

@Injectable()
export class CampaignsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly messageOrchestrator: MessageOrchestratorService,
    private readonly sesProvider: SESProvider,
    private readonly emailValidationService: EmailValidationService,
    private readonly logger: LoggerService,
    private readonly wsService: WebSocketService,
  ) {
    this.logger.setContext('CampaignsService');
  }

  async create(workspaceId: string, dto: CreateCampaignDto, userId: string): Promise<Prisma.CampaignGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // If contactIds provided, validate they exist
    let totalRecipients = 0;
    let targetRules = dto.targetRules || {};
    
    if (dto.contactIds && dto.contactIds.length > 0) {
      const contacts = await this.db.contact.findMany({
        where: {
          id: { in: dto.contactIds },
          workspaceId,
        },
      });
      totalRecipients = contacts.length;
      // Store contactIds in targetRules so we can use them when sending
      targetRules = {
        ...targetRules,
        contactIds: dto.contactIds,
      };
    } else if (dto.segmentId) {
      // Get segment count
      const segment = await this.db.segment.findFirst({
        where: { id: dto.segmentId, workspaceId },
      });
      if (segment) {
        totalRecipients = segment.cachedCount || 0;
      }
    }

    const campaign = await this.db.campaign.create({
      data: {
        workspaceId,
        name: dto.name,
        channel: dto.channel,
        subject: dto.subject,
        content: dto.content as Prisma.InputJsonValue,
        templateId: dto.templateId,
        segmentId: dto.segmentId,
        targetRules: targetRules as Prisma.InputJsonValue,
        scheduleAt: dto.scheduleAt ? new Date(dto.scheduleAt) : null,
        timezone: dto.timezone,
        useSmartSend: dto.useSmartSend ?? false,
        isAbTest: dto.isAbTest ?? false,
        abVariants: dto.abVariants as Prisma.InputJsonValue,
        dltTemplateId: dto.dltTemplateId,
        status: 'DRAFT',
        totalRecipients,
        createdBy: userId,
      },
    });

    // Log campaign creation
    this.logger.logStructured({
      level: 'info',
      message: 'Campaign created',
      userId,
      workspaceId,
      campaignId: campaign.id,
      action: 'campaign.create',
      metadata: {
        campaignName: dto.name,
        channel: dto.channel,
        totalRecipients,
        scheduled: !!dto.scheduleAt,
      },
    });

    return campaign;
  }

  async findAll(workspaceId: string, options?: {
    page?: number;
    limit?: number;
    channel?: string;
    status?: string;
  }): Promise<{
    data: Prisma.CampaignGetPayload<{}>[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    const { page = 1, limit = 25, channel, status } = options || {};
    const skip = (page - 1) * limit;

    const where: any = {
      workspaceId,
      ...(channel && { channel }),
      ...(status && { status }),
    };

    const [campaigns, total] = await Promise.all([
      this.db.campaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.db.campaign.count({ where }),
    ]);

    // Calculate progress for each campaign (sent count / total recipients)
    const campaignsWithProgress = await Promise.all(
      campaigns.map(async (campaign: any) => {
        // Count messages that have been sent (SENT, DELIVERED, BOUNCED, FAILED, or has sentAt)
        const sentCount = await this.db.message.count({
          where: {
            campaignId: campaign.id,
            OR: [
              { status: { in: [MessageStatus.SENT, MessageStatus.DELIVERED, MessageStatus.BOUNCED, MessageStatus.FAILED] } },
              { sentAt: { not: null } },
            ],
          },
        });

        // Count queued/paused messages (still waiting to be sent)
        const queuedCount = await this.db.message.count({
          where: {
            campaignId: campaign.id,
            status: { in: [MessageStatus.QUEUED, MessageStatus.PAUSED, MessageStatus.SENDING] },
          },
        });

        // Count delivered messages (status DELIVERED or has deliveredAt)
        const delivered = await this.db.message.count({
          where: {
            campaignId: campaign.id,
            OR: [
              { status: MessageStatus.DELIVERED },
              { deliveredAt: { not: null } },
            ],
          },
        });

        // Count opened messages (has openedAt)
        const opened = await this.db.message.count({
          where: {
            campaignId: campaign.id,
            openedAt: { not: null },
          },
        });

        // Count clicked messages (has clickedAt)
        const clicked = await this.db.message.count({
          where: {
            campaignId: campaign.id,
            clickedAt: { not: null },
          },
        });

        // Count bounced messages (status BOUNCED or has bouncedAt)
        const bounced = await this.db.message.count({
          where: {
            campaignId: campaign.id,
            OR: [
              { status: MessageStatus.BOUNCED },
              { bouncedAt: { not: null } },
            ],
          },
        });

        // Calculate progress percentage
        // Use total message count (sent + queued) instead of totalRecipients
        // This handles resent campaigns correctly where new messages are created
        const totalMessages = sentCount + queuedCount;
        const progressPercentage = totalMessages > 0 
          ? Math.round((sentCount / totalMessages) * 100) 
          : 0;

        return {
          ...campaign,
          sentCount,
          queuedCount,
          progressPercentage,
          delivered,
          opened,
          clicked,
          bounced,
        };
      })
    );

    return {
      data: campaignsWithProgress,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, workspaceId: string): Promise<Prisma.CampaignGetPayload<{
    include: {
      segment: true;
      messages: {
        take: 10;
        orderBy: { sentAt: 'desc' };
      };
    };
  }> | null> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
      include: {
        segment: true,
        messages: {
          take: 10,
          orderBy: { sentAt: 'desc' },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    return campaign;
  }

  async update(id: string, workspaceId: string, dto: UpdateCampaignDto): Promise<Prisma.CampaignGetPayload<{}>> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Don't allow status changes if already sent
    if (dto.status && campaign.status === 'SENT' && dto.status !== 'SENT') {
      throw new BadRequestException('Cannot change status of a sent campaign');
    }

    const updateData: Prisma.CampaignUpdateInput = {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.subject !== undefined && { subject: dto.subject }),
      ...(dto.content !== undefined && { content: dto.content as Prisma.InputJsonValue }),
      ...(dto.templateId !== undefined && { templateId: dto.templateId }),
      ...(dto.segmentId !== undefined && { segmentId: dto.segmentId }),
      ...(dto.targetRules !== undefined && { targetRules: dto.targetRules as Prisma.InputJsonValue }),
      ...(dto.scheduleAt !== undefined && { scheduleAt: dto.scheduleAt ? new Date(dto.scheduleAt) : null }),
      ...(dto.timezone !== undefined && { timezone: dto.timezone }),
      ...(dto.useSmartSend !== undefined && { useSmartSend: dto.useSmartSend }),
      ...(dto.isAbTest !== undefined && { isAbTest: dto.isAbTest }),
      ...(dto.abVariants !== undefined && { abVariants: dto.abVariants as Prisma.InputJsonValue }),
      ...(dto.dltTemplateId !== undefined && { dltTemplateId: dto.dltTemplateId }),
      ...(dto.status !== undefined && { status: dto.status }),
    };

    return this.db.campaign.update({
      where: { id },
      data: updateData,
    });
  }

  async send(id: string, workspaceId: string): Promise<{ success: boolean; queuedCount: number }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Validate campaign is ready to send
    if (campaign.status === 'SENT' || campaign.status === 'SENDING') {
      throw new BadRequestException(`Campaign is already ${campaign.status.toLowerCase()}`);
    }

    if (campaign.status !== 'DRAFT' && campaign.status !== 'SCHEDULED') {
      throw new BadRequestException(`Cannot send campaign with status: ${campaign.status}`);
    }

    // Get recipient contact IDs
    let contactIds: string[] = [];

    // Build WHERE clause to filter out unsubscribed contacts
    const baseContactFilter: any = {
      workspaceId,
      status: { not: 'UNSUBSCRIBED' }, // Exclude unsubscribed contacts
      unsubscribedAt: null, // Exclude contacts with unsubscribe timestamp
    };

    // Add channel-specific consent filter
    if (campaign.channel === Channel.EMAIL) {
      baseContactFilter.consentEmail = true;
    } else if (campaign.channel === Channel.SMS) {
      baseContactFilter.consentSMS = true;
    } else if (campaign.channel === Channel.WHATSAPP) {
      baseContactFilter.consentWA = true;
    }

    if (campaign.segmentId) {
      // Get contacts from segment - evaluate segment rules
      const segment = await this.db.segment.findFirst({
        where: { id: campaign.segmentId, workspaceId },
      });

      if (!segment) {
        throw new NotFoundException('Segment not found');
      }

      // Evaluate segment to get matching contact IDs (filtered by consent)
      // Note: This requires the SegmentsService - for now, we'll use a simplified approach
      // In production, you should inject SegmentsService and use evaluateSegment()
      const contacts = await this.db.contact.findMany({
        where: {
          ...baseContactFilter,
          // TODO: Add segment rule evaluation here
          // For now, we'll get all contacts (this should be fixed to evaluate segment rules)
        },
        select: { id: true },
      });

      contactIds = contacts.map((c: Contact) => c.id);
    } else {
      // Check if contactIds were stored in targetRules
      const targetRules = campaign.targetRules as any;
      if (targetRules && Array.isArray(targetRules.contactIds) && targetRules.contactIds.length > 0) {
        // Use stored contactIds from when campaign was created
        // Filter them to exclude unsubscribed contacts
        const validContacts = await this.db.contact.findMany({
          where: {
            ...baseContactFilter,
            id: { in: targetRules.contactIds },
          },
          select: { id: true },
        });

        contactIds = validContacts.map((c: Contact) => c.id);
      } else {
        // Fallback: This shouldn't happen if campaign was created correctly
        throw new BadRequestException('No recipients specified for this campaign. Please recreate the campaign with contacts or a segment.');
      }
    }

    if (contactIds.length === 0) {
      throw new BadRequestException('No valid recipients found for this campaign. All contacts may be unsubscribed or lack consent.');
    }

    // Queue messages via orchestrator
    const queuedCount = await this.messageOrchestrator.queueCampaignMessages(
      id,
      workspaceId,
      contactIds,
    );

    // Log campaign send
    this.logger.logStructured({
      level: 'info',
      message: 'Campaign sent to queue',
      workspaceId,
      campaignId: id,
      action: 'campaign.send',
      metadata: {
        campaignName: campaign.name,
        channel: campaign.channel,
        queuedCount,
        totalRecipients: contactIds.length,
      },
    });

    return {
      success: true,
      queuedCount,
    };
  }

  /**
   * Pause a campaign that is currently sending
   */
  async pause(id: string, workspaceId: string): Promise<{ success: boolean; message: string }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Only allow pausing campaigns that are currently sending
    if (campaign.status !== 'SENDING' && campaign.status !== 'SCHEDULED') {
      throw new BadRequestException(`Cannot pause campaign with status: ${campaign.status}. Only SENDING or SCHEDULED campaigns can be paused.`);
    }

    // Update campaign status
    await this.db.campaign.update({
      where: { id },
      data: {
        status: 'PAUSED',
      },
    });

    // Update all QUEUED messages to PAUSED status (they won't be processed)
    const queuedMessages = await this.db.message.findMany({
      where: {
        campaignId: id,
        status: MessageStatus.QUEUED,
      },
    });

    if (queuedMessages.length > 0) {
      await this.db.message.updateMany({
        where: {
          campaignId: id,
          status: MessageStatus.QUEUED,
        },
        data: {
          status: MessageStatus.PAUSED,
        },
      });
    }

    // Log campaign pause
    this.logger.logStructured({
      level: 'info',
      message: 'Campaign paused',
      workspaceId,
      campaignId: id,
      action: 'campaign.pause',
      metadata: {
        campaignName: campaign.name,
        pausedMessages: queuedMessages.length,
      },
    });

    // Emit WebSocket event
    this.wsService.emitCampaignStatusUpdate(workspaceId, id, 'PAUSED', {
      pausedMessages: queuedMessages.length,
    });

    return {
      success: true,
      message: `Campaign paused. ${queuedMessages.length} queued message(s) will not be sent.`,
    };
  }

  /**
   * Resume a paused campaign
   */
  async resume(id: string, workspaceId: string): Promise<{ success: boolean; queuedCount: number }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Only allow resuming paused campaigns
    if (campaign.status !== 'PAUSED') {
      throw new BadRequestException(`Cannot resume campaign with status: ${campaign.status}. Only PAUSED campaigns can be resumed.`);
    }

    // Get paused messages and re-queue them
    const pausedMessages = await this.db.message.findMany({
      where: {
        campaignId: id,
        status: MessageStatus.PAUSED,
      },
      include: {
        contact: true,
      },
    });

    let requeuedCount = 0;

    // Re-queue paused messages
    for (const message of pausedMessages) {
      try {
        // Update message status back to QUEUED
        await this.db.message.update({
          where: { id: message.id },
          data: {
            status: MessageStatus.QUEUED,
            queuedAt: new Date(),
          },
        });

        // Re-queue the message
        await this.messageOrchestrator.queueMessage({
          messageId: message.id,
          workspaceId,
          campaignId: id,
          contactId: message.contactId,
          channel: campaign.channel,
          to: campaign.channel === 'EMAIL' ? message.contact.email || '' : message.contact.phone || '',
          subject: campaign.subject || undefined,
          content: message.content as any,
          metadata: message.metadata as any,
        });

        requeuedCount++;
      } catch (error: any) {
        this.logger.error(`Failed to re-queue message ${message.id}:`, error);
        // Mark as failed if re-queue fails
        await this.db.message.update({
          where: { id: message.id },
          data: {
            status: MessageStatus.FAILED,
            failedAt: new Date(),
            errorMessage: error.message,
          },
        });
      }
    }

    // Update campaign status to SENDING
    await this.db.campaign.update({
      where: { id },
      data: {
        status: 'SENDING',
      },
    });

    // Log campaign resume
    this.logger.logStructured({
      level: 'info',
      message: 'Campaign resumed',
      workspaceId,
      campaignId: id,
      action: 'campaign.resume',
      metadata: {
        campaignName: campaign.name,
        requeuedCount,
      },
    });

    // Emit WebSocket event
    this.wsService.emitCampaignStatusUpdate(workspaceId, id, 'SENDING', {
      queuedCount: requeuedCount,
    });

    return {
      success: true,
      queuedCount: requeuedCount,
    };
  }

  /**
   * Cancel a campaign (stop sending completely)
   */
  async cancel(id: string, workspaceId: string): Promise<{ success: boolean; message: string }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Only allow canceling campaigns that are sending, scheduled, or paused
    if (!['SENDING', 'SCHEDULED', 'PAUSED'].includes(campaign.status)) {
      throw new BadRequestException(`Cannot cancel campaign with status: ${campaign.status}. Only SENDING, SCHEDULED, or PAUSED campaigns can be cancelled.`);
    }

    // Update campaign status
    await this.db.campaign.update({
      where: { id },
      data: {
        status: 'CANCELLED',
      },
    });

    // Update all QUEUED and PAUSED messages to CANCELLED
    const cancelledMessages = await this.db.message.updateMany({
      where: {
        campaignId: id,
        status: { in: [MessageStatus.QUEUED, MessageStatus.PAUSED] },
      },
      data: {
        status: MessageStatus.CANCELLED,
      },
    });

    // Log campaign cancellation
    this.logger.logStructured({
      level: 'info',
      message: 'Campaign cancelled',
      workspaceId,
      campaignId: id,
      action: 'campaign.cancel',
      metadata: {
        campaignName: campaign.name,
        cancelledMessages: cancelledMessages.count,
      },
    });

    // Emit WebSocket event
    this.wsService.emitCampaignStatusUpdate(workspaceId, id, 'CANCELLED', {
      cancelledMessages: cancelledMessages.count,
    });

    return {
      success: true,
      message: `Campaign cancelled. ${cancelledMessages.count} message(s) will not be sent.`,
    };
  }

  async delete(id: string, workspaceId: string): Promise<{ success: boolean }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Don't allow deletion of sent campaigns
    if (campaign.status === 'SENT') {
      throw new BadRequestException('Cannot delete a sent campaign');
    }

    await this.db.campaign.delete({
      where: { id },
    });

    return { success: true };
  }

  /**
   * Get campaign recipients with delivery status
   */
  async getRecipients(
    id: string,
    workspaceId: string,
    options: {
      page?: number;
      limit?: number;
      status?: string;
      search?: string;
    } = {},
  ): Promise<{
    data: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    const page = options.page || 1;
    const limit = options.limit || 50;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = { campaignId: id };
    if (options.status) {
      where.status = options.status;
    }

    // Get messages with contact details
    const messages = await this.db.message.findMany({
      where,
      include: {
        contact: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
      orderBy: { queuedAt: 'desc' },
      skip,
      take: limit,
    });

    // Filter by search if provided
    let filteredMessages = messages;
    if (options.search) {
      const searchLower = options.search.toLowerCase();
      filteredMessages = messages.filter(
        (msg: any) =>
          msg.contact?.email?.toLowerCase().includes(searchLower) ||
          msg.contact?.firstName?.toLowerCase().includes(searchLower) ||
          msg.contact?.lastName?.toLowerCase().includes(searchLower),
      );
    }

    const total = await this.db.message.count({ where });

    const data = filteredMessages.map((msg: any) => ({
      id: msg.id,
      contact: {
        id: msg.contact?.id,
        name: [msg.contact?.firstName, msg.contact?.lastName].filter(Boolean).join(' ') || 'N/A',
        email: msg.contact?.email || msg.contact?.phone || 'N/A',
      },
      status: msg.status,
      queuedAt: msg.queuedAt,
      sentAt: msg.sentAt,
      deliveredAt: msg.deliveredAt,
      openedAt: msg.openedAt,
      clickedAt: msg.clickedAt,
      bouncedAt: msg.bouncedAt,
      failedAt: msg.failedAt,
      errorMessage: msg.errorMessage,
      metadata: msg.metadata,
    }));

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get campaign content preview
   */
  async getPreview(id: string, workspaceId: string): Promise<any> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    return {
      id: campaign.id,
      name: campaign.name,
      subject: campaign.subject,
      content: campaign.content,
      channel: campaign.channel,
    };
  }

  /**
   * Export campaign report
   */
  async exportReport(id: string, workspaceId: string, format: string): Promise<any> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Get analytics
    const analytics = await this.getCampaignAnalytics(id, workspaceId);

    // Get all recipients
    const messages = await this.db.message.findMany({
      where: { campaignId: id },
      include: {
        contact: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
    });

    if (format === 'csv') {
      // Build CSV content
      const csvRows = [
        ['Campaign Report'],
        ['Campaign Name', campaign.name],
        ['Channel', campaign.channel],
        ['Status', campaign.status],
        ['Created', campaign.createdAt?.toISOString() || ''],
        [''],
        ['Metrics'],
        ['Sent', analytics.metrics.sent.toString()],
        ['Delivered', analytics.metrics.delivered.toString()],
        ['Opened', analytics.metrics.opened.toString()],
        ['Clicked', analytics.metrics.clicked.toString()],
        ['Bounced', analytics.metrics.bounced.toString()],
        [''],
        ['Recipients'],
        ['Contact Name', 'Email/Phone', 'Status', 'Sent At', 'Delivered At', 'Opened At', 'Clicked At'],
        ...messages.map((msg: any) => [
          [msg.contact?.firstName, msg.contact?.lastName].filter(Boolean).join(' ') || 'N/A',
          msg.contact?.email || msg.contact?.phone || 'N/A',
          msg.status,
          msg.sentAt?.toISOString() || '',
          msg.deliveredAt?.toISOString() || '',
          msg.openedAt?.toISOString() || '',
          msg.clickedAt?.toISOString() || '',
        ]),
      ];

      const csvContent = csvRows.map((row: string[]) => row.map((cell: string) => `"${cell}"`).join(',')).join('\n');

      return {
        format: 'csv',
        content: csvContent,
        filename: `campaign-${campaign.name.replace(/\s+/g, '-')}-${Date.now()}.csv`,
      };
    }

    // For JSON format
    return {
      campaign: {
        id: campaign.id,
        name: campaign.name,
        channel: campaign.channel,
        status: campaign.status,
        createdAt: campaign.createdAt,
      },
      analytics,
      recipients: messages.map((msg: any) => ({
        contact: {
          name: [msg.contact?.firstName, msg.contact?.lastName].filter(Boolean).join(' ') || 'N/A',
          email: msg.contact?.email || msg.contact?.phone,
        },
        status: msg.status,
        sentAt: msg.sentAt,
        deliveredAt: msg.deliveredAt,
        openedAt: msg.openedAt,
        clickedAt: msg.clickedAt,
      })),
    };
  }

  async getStats(workspaceId: string): Promise<{
    totalCampaigns: number;
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalClicked: number;
  }> {
    const campaigns = await this.db.campaign.aggregate({
      where: { workspaceId },
      _sum: {
        totalRecipients: true,
        delivered: true,
        opened: true,
        clicked: true,
      },
      _count: true,
    });

    return {
      totalCampaigns: campaigns._count,
      totalSent: campaigns._sum.totalRecipients || 0,
      totalDelivered: campaigns._sum.delivered || 0,
      totalOpened: campaigns._sum.opened || 0,
      totalClicked: campaigns._sum.clicked || 0,
    };
  }

  /**
   * Get detailed analytics for a specific campaign
   */
  async getCampaignAnalytics(id: string, workspaceId: string): Promise<{
    campaign: any;
    metrics: {
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
      bounced: number;
      complained: number;
      deliveryRate: number;
      openRate: number;
      clickRate: number;
      bounceRate: number;
    };
    timeline: Array<{
      date: string;
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
    }>;
    messageStatus: {
      queued: number;
      sending: number;
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
      bounced: number;
      failed: number;
    };
    topLinks?: Array<{
      url: string;
      clicks: number;
    }>;
  }> {
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
      include: {
        segment: true,
      },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Get message statistics
    const messages = await this.db.message.findMany({
      where: { campaignId: id },
      select: {
        status: true,
        sentAt: true,
        deliveredAt: true,
        openedAt: true,
        clickedAt: true,
        bouncedAt: true,
        metadata: true,
      },
    });

    // Calculate metrics - use actual message counts for accuracy
    // Count messages that have been sent (have sentAt timestamp or are in sent/delivered/bounced/failed status)
    const sentMessages = messages.filter((m: Message) => 
      m.status === 'SENT' || 
      m.status === 'DELIVERED' || 
      m.status === 'BOUNCED' || 
      m.status === 'FAILED' ||
      m.sentAt !== null
    );
    
    // Use actual message count, fallback to totalRecipients if no messages yet
    const sent = sentMessages.length > 0 ? sentMessages.length : (campaign.totalRecipients || 0);
    
    // Count delivered messages (status DELIVERED or has deliveredAt)
    const delivered = messages.filter((m: Message) => m.status === 'DELIVERED' || m.deliveredAt !== null).length;
    
    // Count opened messages (has openedAt)
    const opened = messages.filter((m: Message) => m.openedAt !== null).length;
    
    // Count clicked messages (has clickedAt)
    const clicked = messages.filter((m: Message) => m.clickedAt !== null).length;
    
    // Count bounced messages (status BOUNCED or has bouncedAt)
    const bounced = messages.filter((m: Message) => m.status === 'BOUNCED' || m.bouncedAt !== null).length;
    
    // Complained count from campaign (not tracked per message yet)
    const complained = campaign.complained || 0;

    const deliveryRate = sent > 0 ? (delivered / sent) * 100 : 0;
    const openRate = delivered > 0 ? (opened / delivered) * 100 : 0;
    const clickRate = delivered > 0 ? (clicked / delivered) * 100 : 0;
    const bounceRate = sent > 0 ? (bounced / sent) * 100 : 0;

    // Message status breakdown (cumulative - based on timestamps, not current status)
    const messageStatus = {
      queued: messages.filter((m: Message) => m.status === 'QUEUED').length,
      sending: messages.filter((m: Message) => m.status === 'SENDING').length,
      sent: messages.filter((m: Message) => m.sentAt !== null).length,
      delivered: messages.filter((m: Message) => m.deliveredAt !== null).length,
      opened: messages.filter((m: Message) => m.openedAt !== null).length,
      clicked: messages.filter((m: Message) => m.clickedAt !== null).length,
      bounced: messages.filter((m: Message) => m.status === 'BOUNCED').length,
      failed: messages.filter((m: Message) => m.status === 'FAILED').length,
    };

    // Timeline data (last 7 days)
    const timeline: Array<{
      date: string;
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      const dayMessages = messages.filter((m: Message) => {
        if (!m.sentAt) return false;
        const msgDate = new Date(m.sentAt).toISOString().split('T')[0];
        return msgDate === dateStr;
      });

      timeline.push({
        date: dateStr,
        sent: dayMessages.length,
        delivered: dayMessages.filter((m: Message) => m.deliveredAt).length,
        opened: dayMessages.filter((m: Message) => m.openedAt).length,
        clicked: dayMessages.filter((m: Message) => m.clickedAt).length,
      });
    }

    // Extract top clicked links from metadata
    const linkClicks: Record<string, number> = {};
    messages.forEach((m: Message) => {
      if (m.clickedAt && m.metadata && typeof m.metadata === 'object') {
        const metadata = m.metadata as any;
        if (metadata.clickedLink) {
          linkClicks[metadata.clickedLink] = (linkClicks[metadata.clickedLink] || 0) + 1;
        }
      }
    });

    const topLinks = Object.entries(linkClicks)
      .map(([url, clicks]) => ({ url, clicks }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 10);

    return {
      campaign,
      metrics: {
        sent,
        delivered,
        opened,
        clicked,
        bounced,
        complained,
        deliveryRate: Math.round(deliveryRate * 100) / 100,
        openRate: Math.round(openRate * 100) / 100,
        clickRate: Math.round(clickRate * 100) / 100,
        bounceRate: Math.round(bounceRate * 100) / 100,
      },
      timeline,
      messageStatus,
      topLinks: topLinks.length > 0 ? topLinks : undefined,
    };
  }

  /**
   * Duplicate campaign - creates a new draft copy with same content
   */
  async duplicate(
    id: string,
    workspaceId: string,
    userId: string,
    dto: DuplicateCampaignDto,
  ): Promise<Prisma.CampaignGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Get original campaign
    const original = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!original) {
      throw new NotFoundException('Campaign not found');
    }

    // Calculate recipients for new segment if provided
    let totalRecipients = original.totalRecipients;
    let segmentId = dto.segmentId || original.segmentId;

    if (dto.segmentId && dto.segmentId !== original.segmentId) {
      const segment = await this.db.segment.findFirst({
        where: { id: dto.segmentId, workspaceId },
      });
      if (segment) {
        totalRecipients = segment.cachedCount || 0;
      }
    }

    // Create duplicate campaign
    const duplicatedCampaign = await this.db.campaign.create({
      data: {
        workspaceId,
        name: dto.name || `Copy of ${original.name}`,
        channel: original.channel,
        subject: original.subject,
        content: original.content as Prisma.InputJsonValue,
        templateId: original.templateId,
        segmentId,
        targetRules: original.targetRules,
        scheduleAt: null, // Don't copy schedule
        timezone: original.timezone,
        useSmartSend: original.useSmartSend,
        isAbTest: original.isAbTest,
        abVariants: original.abVariants,
        dltTemplateId: original.dltTemplateId,
        status: 'DRAFT', // Always start as draft
        totalRecipients,
        createdBy: userId,
        // Don't copy these fields (they're for sent campaigns):
        // sent, delivered, opened, clicked, bounced, complained, failed
        // sentAt, completedAt
      },
    });

    return duplicatedCampaign;
  }

  /**
   * Resend campaign to filtered audience (non-openers, non-clickers, etc.)
   */
  async resend(
    id: string,
    workspaceId: string,
    dto: ResendCampaignDto,
  ): Promise<{ message: string; recipientCount: number }> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Get campaign
    const campaign = await this.db.campaign.findFirst({
      where: { id, workspaceId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Campaign must be sent or previously sent (SENDING status means it was sent before)
    if (!['SENT', 'FAILED', 'SENDING'].includes(campaign.status)) {
      throw new BadRequestException('Can only resend campaigns that have been sent');
    }

    // Check minimum time since last send (only if minHoursSinceLastSend is provided)
    // If not provided, allow immediate resend (useful for testing)
    if (dto.minHoursSinceLastSend !== undefined && dto.minHoursSinceLastSend > 0) {
      const minHours = dto.minHoursSinceLastSend;
      const minTime = new Date(Date.now() - minHours * 60 * 60 * 1000);
      
      if (campaign.sentAt && campaign.sentAt > minTime) {
        const hoursAgo = Math.floor((Date.now() - campaign.sentAt.getTime()) / (1000 * 60 * 60));
        throw new BadRequestException(
          `Campaign was sent ${hoursAgo} hours ago. Must wait at least ${minHours} hours before resending.`
        );
      }
    }

    // Get contacts based on filter
    let contactIds: string[] = [];

    switch (dto.filter) {
      case ResendFilter.NON_OPENERS:
        // Get contacts who received but didn't open
        const nonOpeners = await this.db.message.findMany({
          where: {
            campaignId: id,
            status: { in: ['SENT' as MessageStatus, 'DELIVERED' as MessageStatus] },
            openedAt: null,
          },
          select: { contactId: true },
        });
        contactIds = nonOpeners.map((m: Message) => m.contactId);
        break;

      case ResendFilter.NON_CLICKERS:
        // Get contacts who opened but didn't click
        const nonClickers = await this.db.message.findMany({
          where: {
            campaignId: id,
            status: { in: ['SENT' as MessageStatus, 'DELIVERED' as MessageStatus] },
            openedAt: { not: null },
            clickedAt: null,
          },
          select: { contactId: true },
        });
        contactIds = nonClickers.map((m: Message) => m.contactId);
        break;

      case ResendFilter.BOUNCED:
        // Get contacts whose messages bounced
        const bounced = await this.db.message.findMany({
          where: {
            campaignId: id,
            status: 'BOUNCED' as MessageStatus,
          },
          select: { contactId: true },
        });
        contactIds = bounced.map((m: Message) => m.contactId);
        break;

      case ResendFilter.ALL:
        // Get all original recipients
        const all = await this.db.message.findMany({
          where: { campaignId: id },
          select: { contactId: true },
        });
        contactIds = all.map((m: Message) => m.contactId);
        break;
    }

    if (contactIds.length === 0) {
      throw new BadRequestException(`No contacts match the filter: ${dto.filter}`);
    }

    // Get unique contact IDs
    contactIds = [...new Set(contactIds)];

    // Build WHERE clause to filter out unsubscribed contacts
    const contactFilter: any = {
      id: { in: contactIds },
      workspaceId,
      status: { not: 'UNSUBSCRIBED' }, // Exclude unsubscribed contacts
      unsubscribedAt: null, // Exclude contacts with unsubscribe timestamp
    };

    // Add channel-specific consent filter
    if (campaign.channel === Channel.EMAIL) {
      contactFilter.consentEmail = true;
    } else if (campaign.channel === Channel.SMS) {
      contactFilter.consentSMS = true;
    } else if (campaign.channel === Channel.WHATSAPP) {
      contactFilter.consentWA = true;
    }

    // Get full contact objects (filtered by consent & subscription status)
    const contacts = await this.db.contact.findMany({
      where: contactFilter,
    });

    if (contacts.length === 0) {
      throw new BadRequestException(`No valid recipients found. All contacts may be unsubscribed or lack consent.`);
    }

    // Queue messages for resend (one by one)
    for (const contact of contacts) {
      // Create message record first
      const message = await this.db.message.create({
        data: {
          campaignId: campaign.id,
          contactId: contact.id,
          channel: campaign.channel,
          status: 'QUEUED',
        },
      });

      await this.messageOrchestrator.queueMessage({
        messageId: message.id,
        workspaceId,
        campaignId: campaign.id,
        channel: campaign.channel as Channel,
        contactId: contact.id,
        to: contact.email || contact.phone || '',
        subject: campaign.subject || undefined,
        content: typeof campaign.content === 'object' ? campaign.content as Record<string, any> : String(campaign.content),
        metadata: {
          campaignId: campaign.id,
          campaignName: campaign.name,
          resent: true,
          resentFilter: dto.filter,
        },
      });
    }

    // Update campaign status - only change to SENDING if it was SENT or FAILED
    // If already SENDING, keep it as SENDING (don't reset sentAt)
    const updateData: any = {
      status: 'SENDING',
    };
    
    // Only update sentAt if campaign was previously SENT or FAILED
    // This allows multiple resends without resetting the original sentAt
    if (campaign.status === 'SENT' || campaign.status === 'FAILED') {
      updateData.sentAt = new Date();
    }
    
    await this.db.campaign.update({
      where: { id },
      data: updateData,
    });

    return {
      message: `Campaign resending to ${contacts.length} contacts (${dto.filter})`,
      recipientCount: contacts.length,
    };
  }

  /**
   * Check and update campaign status based on message states
   * This can be called manually or scheduled to fix stuck campaigns
   */
  async checkAndUpdateCampaignStatus(campaignId: string): Promise<{ updated: boolean; status?: string }> {
    try {
      const campaign = await this.db.campaign.findUnique({
        where: { id: campaignId },
        select: { id: true, status: true },
      });

      if (!campaign) {
        throw new NotFoundException('Campaign not found');
      }

      // Only check campaigns that are in SENDING status
      if (campaign.status !== 'SENDING') {
        return { updated: false };
      }

      // Get all messages for this campaign
      const messages = await this.db.message.findMany({
        where: { campaignId },
        select: { status: true },
      });

      if (messages.length === 0) {
        return { updated: false };
      }

      // Count messages by status
      const statusCounts = messages.reduce((acc: Record<string, number>, m: Message) => {
        acc[m.status] = (acc[m.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Check if all messages are in a final state (no QUEUED, PAUSED, SENDING, or CANCELLED)
      const activeStatuses: MessageStatus[] = [
        MessageStatus.QUEUED,
        MessageStatus.PAUSED,
        MessageStatus.SENDING,
        MessageStatus.CANCELLED,
      ];
      
      const hasActiveMessages = messages.some((m: Message) => 
        activeStatuses.includes(m.status as MessageStatus)
      );

      // If no active messages, all are complete
      if (!hasActiveMessages) {
        // Update campaign status to SENT
        await this.db.campaign.update({
          where: { id: campaignId },
          data: {
            status: 'SENT',
            // Don't update sentAt if it already exists (preserve original send time)
            ...(campaign.status === 'SENDING' && !campaign.sentAt ? { sentAt: new Date() } : {}),
            completedAt: new Date(),
          },
        });

        this.logger.log(`Campaign ${campaignId} status updated to SENT (all messages complete)`);
        return { updated: true, status: 'SENT' };
      }

      return { updated: false };
    } catch (error: any) {
      this.logger.error(`Failed to update campaign status for ${campaignId}:`, error);
      throw error;
    }
  }

  /**
   * Fix stuck campaigns (SENDING status but all messages are complete)
   * Can be called manually or via a scheduled job
   */
  async fixStuckCampaigns(workspaceId?: string): Promise<{ fixed: number; campaigns: string[] }> {
    try {
      // Find campaigns in SENDING status
      const where: any = { status: 'SENDING' };
      if (workspaceId) {
        where.workspaceId = workspaceId;
      }

      const stuckCampaigns = await this.db.campaign.findMany({
        where,
        select: { id: true },
      });

      const fixedCampaigns: string[] = [];

      for (const campaign of stuckCampaigns) {
        const result = await this.checkAndUpdateCampaignStatus(campaign.id);
        if (result.updated) {
          fixedCampaigns.push(campaign.id);
        }
      }

      this.logger.log(`Fixed ${fixedCampaigns.length} stuck campaigns`);
      return { fixed: fixedCampaigns.length, campaigns: fixedCampaigns };
    } catch (error: any) {
      this.logger.error('Failed to fix stuck campaigns:', error);
      throw error;
    }
  }

  /**
   * Generate HTML from email blocks
   * Uses shared @viziqo/shared package (DRY principle - single source of truth)
   */
  private generateHtmlFromBlocks(blocks: EmailBlock[]): string {
    return generateEmailHtml(blocks);
  }

  /**
   * Send test email - sends immediately to specified recipients (bypasses queue)
   * Campaign ID is optional - test emails can be sent without creating a campaign
   */
  async sendTest(
    campaignId: string,
    workspaceId: string,
    dto: SendTestEmailDto,
    userId?: string,
  ): Promise<{
    success: boolean;
    message: string;
    results: Array<{ email: string; status: 'sent' | 'failed'; error?: string }>;
  }> {
    // Get campaign (optional - test emails don't require a saved campaign)
    let campaign = null;
    if (campaignId && campaignId !== 'test') {
      campaign = await this.db.campaign.findFirst({
        where: { id: campaignId, workspaceId },
      });
    }

    // Only allow email campaigns for now
    if (campaign && campaign.channel !== Channel.EMAIL) {
      throw new BadRequestException('Test sending is only available for email campaigns');
    }

    // Use provided subject or fall back to campaign subject
    const subject = dto.subject || campaign?.subject;
    if (!subject) {
      throw new BadRequestException('Subject is required for test email');
    }

    // Use provided content or fall back to campaign content
    const contentToUse = dto.content || campaign?.content;
    if (!contentToUse) {
      throw new BadRequestException('Content is required for test email');
    }

    // Extract HTML content
    let html = '';
    const content = contentToUse as any;
    
    if (typeof content === 'string') {
      html = content;
    } else if (content?.html) {
      html = content.html;
    } else if (content?.blocks && Array.isArray(content.blocks)) {
      // Generate HTML from blocks if HTML not present
      html = this.generateHtmlFromBlocks(content.blocks);
    } else {
      throw new BadRequestException('Campaign content is invalid or empty');
    }

    // Send test emails immediately (bypass queue)
    const results: Array<{ email: string; status: 'sent' | 'failed'; error?: string }> = [];
    
    for (const email of dto.recipients) {
      try {
        // Send directly via SES (no queue)
        await this.sesProvider.send({
          from: process.env.AWS_SES_FROM_EMAIL || 'noreply@yourdomain.com',
          to: email,
          subject: `[TEST] ${subject}`,
          content: html,
          metadata: {
            workspaceId,
            campaignId: campaign?.id || null,
            contactId: null, // Test emails don't have a contact
            messageId: null, // Test emails don't create message records
          },
        });

        results.push({ email, status: 'sent' });
      } catch (error: any) {
        this.logger.error(`Failed to send test email to ${email}: ${error.message}`, error.stack);
        results.push({ 
          email, 
          status: 'failed', 
          error: error.message || 'Unknown error' 
        });
      }
    }

    const successCount = results.filter((r: any) => r.status === 'sent').length;
    const failCount = results.filter((r: any) => r.status === 'failed').length;

    // ✅ LOG TEST EMAIL (Audit Trail) - Prisma client regenerated
    try {
      await this.db.testEmailLog.create({
        data: {
          workspaceId,
          campaignId: campaign?.id || null,
          sentBy: userId || null, // Track who sent the test
          subject,
          recipients: dto.recipients,
          content: contentToUse,
          success: successCount > 0,
          errorMessage: failCount > 0 ? `${failCount} of ${dto.recipients.length} failed` : null,
          results: results as any,
          providerMsgIds: [], // SES doesn't return Message IDs in sync mode
          ipAddress: null, // TODO: Add IP tracking if needed
          userAgent: null, // TODO: Add user agent tracking if needed
        },
      });

      // Log test email send with Winston
      this.logger.logStructured({
        level: 'info',
        message: 'Test email sent',
        userId: userId || undefined,
        workspaceId,
        campaignId: campaign?.id || undefined,
        action: 'campaign.sendTest',
        metadata: {
          campaignName: campaign?.name,
          recipients: dto.recipients,
          successCount,
          failCount,
        },
      });
    } catch (logError: any) {
      // Don't fail the request if logging fails
      this.logger.error(`Failed to log test email: ${logError.message}`, logError.stack);
    }

    return {
      success: successCount > 0,
      message: `Test sent to ${successCount} of ${dto.recipients.length} recipients${failCount > 0 ? ` (${failCount} failed)` : ''}`,
      results,
    };
  }

  /**
   * Validate email content before sending
   * Performs comprehensive checks: empty content, broken links, spam keywords, etc.
   */
  async validateEmail(dto: ValidateEmailDto): Promise<EmailValidationResult> {
    this.logger.log('Starting email validation');

    const result = await this.emailValidationService.validateEmail({
      subject: dto.subject,
      content: dto.content,
      senderName: dto.senderName,
      senderEmail: dto.senderEmail,
    });

    this.logger.logStructured({
      level: result.isValid ? 'info' : 'warn',
      message: `Email validation ${result.isValid ? 'passed' : 'failed'}`,
      action: 'email.validate',
      metadata: {
        isValid: result.isValid,
        hasWarnings: result.hasWarnings,
        errorCount: result.issues.filter((i) => i.severity === 'error').length,
        warningCount: result.issues.filter((i) => i.severity === 'warning').length,
        infoCount: result.issues.filter((i) => i.severity === 'info').length,
      },
    });

    return result;
  }
}
