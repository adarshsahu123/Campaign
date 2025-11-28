import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';

@Injectable()
export class CampaignsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(workspaceId: string) {
    return this.db.campaign.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getStats(workspaceId: string) {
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
}

