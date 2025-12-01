import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { Prisma, Channel } from '@viziqo/database';
import { MessageOrchestratorService } from '../messaging/services/message-orchestrator.service';

@Injectable()
export class CampaignsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly messageOrchestrator: MessageOrchestratorService,
  ) {}

  async create(workspaceId: string, dto: CreateCampaignDto, userId: string): Promise<Prisma.CampaignGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // If contactIds provided, validate they exist
    let totalRecipients = 0;
    if (dto.contactIds && dto.contactIds.length > 0) {
      const contacts = await this.db.contact.findMany({
        where: {
          id: { in: dto.contactIds },
          workspaceId,
        },
      });
      totalRecipients = contacts.length;
    } else if (dto.segmentId) {
      // Get segment count
      const segment = await this.db.segment.findFirst({
        where: { id: dto.segmentId, workspaceId },
      });
      if (segment) {
        totalRecipients = segment.cachedCount || 0;
      }
    }

    return this.db.campaign.create({
      data: {
        workspaceId,
        name: dto.name,
        channel: dto.channel,
        subject: dto.subject,
        content: dto.content as Prisma.InputJsonValue,
        templateId: dto.templateId,
        segmentId: dto.segmentId,
        targetRules: dto.targetRules as Prisma.InputJsonValue,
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

    return {
      data: campaigns,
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

    if (campaign.segmentId) {
      // Get contacts from segment (simplified - in production, evaluate segment rules)
      const segment = await this.db.segment.findFirst({
        where: { id: campaign.segmentId, workspaceId },
      });

      if (!segment) {
        throw new NotFoundException('Segment not found');
      }

      // For now, get all contacts in workspace (in production, evaluate segment rules)
      const contacts = await this.db.contact.findMany({
        where: {
          workspaceId,
          // Add segment rule evaluation here
        },
        select: { id: true },
      });

      contactIds = contacts.map(c => c.id);
    } else {
      // Get all contacts in workspace (fallback)
      const contacts = await this.db.contact.findMany({
        where: { workspaceId },
        select: { id: true },
      });

      contactIds = contacts.map(c => c.id);
    }

    if (contactIds.length === 0) {
      throw new BadRequestException('No recipients found for this campaign');
    }

    // Queue messages via orchestrator
    const queuedCount = await this.messageOrchestrator.queueCampaignMessages(
      id,
      workspaceId,
      contactIds,
    );

    return {
      success: true,
      queuedCount,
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

    // Calculate metrics
    const sent = campaign.totalRecipients || 0;
    const delivered = campaign.delivered || 0;
    const opened = campaign.opened || 0;
    const clicked = campaign.clicked || 0;
    const bounced = campaign.bounced || 0;
    const complained = campaign.complained || 0;

    const deliveryRate = sent > 0 ? (delivered / sent) * 100 : 0;
    const openRate = delivered > 0 ? (opened / delivered) * 100 : 0;
    const clickRate = delivered > 0 ? (clicked / delivered) * 100 : 0;
    const bounceRate = sent > 0 ? (bounced / sent) * 100 : 0;

    // Message status breakdown
    const messageStatus = {
      queued: messages.filter(m => m.status === 'QUEUED').length,
      sending: messages.filter(m => m.status === 'SENDING').length,
      sent: messages.filter(m => m.status === 'SENT').length,
      delivered: messages.filter(m => m.status === 'DELIVERED').length,
      opened: messages.filter(m => m.openedAt !== null).length,
      clicked: messages.filter(m => m.clickedAt !== null).length,
      bounced: messages.filter(m => m.status === 'BOUNCED').length,
      failed: messages.filter(m => m.status === 'FAILED').length,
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

      const dayMessages = messages.filter((m) => {
        if (!m.sentAt) return false;
        const msgDate = new Date(m.sentAt).toISOString().split('T')[0];
        return msgDate === dateStr;
      });

      timeline.push({
        date: dateStr,
        sent: dayMessages.length,
        delivered: dayMessages.filter(m => m.deliveredAt).length,
        opened: dayMessages.filter(m => m.openedAt).length,
        clicked: dayMessages.filter(m => m.clickedAt).length,
      });
    }

    // Extract top clicked links from metadata
    const linkClicks: Record<string, number> = {};
    messages.forEach((m) => {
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
}
