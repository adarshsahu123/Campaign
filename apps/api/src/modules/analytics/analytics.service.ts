import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { MessageStatus, Channel } from '@viziqo/database';

export interface TimeRange {
  startDate: Date;
  endDate: Date;
}

export interface CampaignMetrics {
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  failed: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
  complaintRate: number;
}

export interface WorkspaceAnalytics {
  overview: {
    totalCampaigns: number;
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalClicked: number;
    totalBounced: number;
    totalComplained: number;
    averageOpenRate: number;
    averageClickRate: number;
    averageDeliveryRate: number;
  };
  byChannel: {
    email: CampaignMetrics;
    sms?: CampaignMetrics;
    whatsapp?: CampaignMetrics;
  };
  trends: Array<{
    date: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
  }>;
  topCampaigns: Array<{
    id: string;
    name: string;
    channel: Channel;
    sent: number;
    openRate: number;
    clickRate: number;
  }>;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('AnalyticsService');
  }

  /**
   * Get comprehensive workspace analytics
   */
  async getWorkspaceAnalytics(
    workspaceId: string,
    timeRange?: TimeRange,
  ): Promise<WorkspaceAnalytics> {
    const startDate = timeRange?.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default: last 30 days
    const endDate = timeRange?.endDate || new Date();

    // Get all campaigns in time range
    const campaigns = await this.db.campaign.findMany({
      where: {
        workspaceId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        messages: {
          select: {
            status: true,
            sentAt: true,
            deliveredAt: true,
            openedAt: true,
            clickedAt: true,
            bouncedAt: true,
            channel: true,
          },
        },
      },
    });

    // Calculate overall metrics
    let totalSent = 0;
    let totalDelivered = 0;
    let totalOpened = 0;
    let totalClicked = 0;
    let totalBounced = 0;
    let totalComplained = 0;

    const channelMetrics: Record<Channel, CampaignMetrics> = {
      EMAIL: this.createEmptyMetrics(),
      SMS: this.createEmptyMetrics(),
      WHATSAPP: this.createEmptyMetrics(),
    };

    // Process each campaign
    for (const campaign of campaigns) {
      const messages = campaign.messages || [];
      const sent = messages.filter((m: { sentAt: Date | null }) => m.sentAt !== null).length || campaign.totalRecipients || 0;
      const delivered = messages.filter((m: { deliveredAt: Date | null }) => m.deliveredAt !== null).length;
      const opened = messages.filter((m: { openedAt: Date | null }) => m.openedAt !== null).length;
      const clicked = messages.filter((m: { clickedAt: Date | null }) => m.clickedAt !== null).length;
      const bounced = messages.filter((m: { bouncedAt: Date | null; status: string }) => m.bouncedAt !== null || m.status === 'BOUNCED').length;
      const complained = campaign.complained || 0;

      totalSent += sent;
      totalDelivered += delivered;
      totalOpened += opened;
      totalClicked += clicked;
      totalBounced += bounced;
      totalComplained += complained;

      // Aggregate by channel
      const channel = campaign.channel as Channel;
      if (channelMetrics[channel]) {
        channelMetrics[channel].sent += sent;
        channelMetrics[channel].delivered += delivered;
        channelMetrics[channel].opened += opened;
        channelMetrics[channel].clicked += clicked;
        channelMetrics[channel].bounced += bounced;
        channelMetrics[channel].complained += complained;
      }
    }

    // Calculate rates for overall
    const averageDeliveryRate = totalSent > 0 ? (totalDelivered / totalSent) * 100 : 0;
    const averageOpenRate = totalDelivered > 0 ? (totalOpened / totalDelivered) * 100 : 0;
    const averageClickRate = totalDelivered > 0 ? (totalClicked / totalDelivered) * 100 : 0;

    // Calculate rates for each channel
    Object.keys(channelMetrics).forEach((channel) => {
      const metrics = channelMetrics[channel as Channel];
      metrics.deliveryRate = metrics.sent > 0 ? (metrics.delivered / metrics.sent) * 100 : 0;
      metrics.openRate = metrics.delivered > 0 ? (metrics.opened / metrics.delivered) * 100 : 0;
      metrics.clickRate = metrics.delivered > 0 ? (metrics.clicked / metrics.delivered) * 100 : 0;
      metrics.bounceRate = metrics.sent > 0 ? (metrics.bounced / metrics.sent) * 100 : 0;
      metrics.complaintRate = metrics.sent > 0 ? (metrics.complained / metrics.sent) * 100 : 0;
    });

    // Generate trends (daily for last 30 days)
    const trends = this.generateTrends(campaigns, startDate, endDate);

    // Get top performing campaigns
    const topCampaigns = campaigns
      .map((campaign: { id: string; name: string; channel: Channel; totalRecipients: number | null; messages?: Array<{ sentAt: Date | null; deliveredAt: Date | null; openedAt: Date | null; clickedAt: Date | null }> }) => {
        const messages = campaign.messages || [];
        const sent = messages.filter((m: { sentAt: Date | null }) => m.sentAt !== null).length || campaign.totalRecipients || 0;
        const delivered = messages.filter((m: { deliveredAt: Date | null }) => m.deliveredAt !== null).length;
        const opened = messages.filter((m: { openedAt: Date | null }) => m.openedAt !== null).length;
        const clicked = messages.filter((m: { clickedAt: Date | null }) => m.clickedAt !== null).length;
        const openRate = delivered > 0 ? (opened / delivered) * 100 : 0;
        const clickRate = delivered > 0 ? (clicked / delivered) * 100 : 0;

        return {
          id: campaign.id,
          name: campaign.name,
          channel: campaign.channel,
          sent,
          openRate: Math.round(openRate * 100) / 100,
          clickRate: Math.round(clickRate * 100) / 100,
        };
      })
      .filter((c: { sent: number }) => c.sent > 0)
      .sort((a: { openRate: number }, b: { openRate: number }) => b.openRate - a.openRate)
      .slice(0, 10);

    return {
      overview: {
        totalCampaigns: campaigns.length,
        totalSent,
        totalDelivered,
        totalOpened,
        totalClicked,
        totalBounced,
        totalComplained,
        averageOpenRate: Math.round(averageOpenRate * 100) / 100,
        averageClickRate: Math.round(averageClickRate * 100) / 100,
        averageDeliveryRate: Math.round(averageDeliveryRate * 100) / 100,
      },
      byChannel: {
        email: channelMetrics.EMAIL,
        ...(channelMetrics.SMS.sent > 0 && { sms: channelMetrics.SMS }),
        ...(channelMetrics.WHATSAPP.sent > 0 && { whatsapp: channelMetrics.WHATSAPP }),
      },
      trends,
      topCampaigns,
    };
  }

  /**
   * Get time-series analytics (hourly/daily/weekly)
   */
  async getTimeSeriesAnalytics(
    workspaceId: string,
    granularity: 'hourly' | 'daily' | 'weekly' = 'daily',
    days: number = 30,
  ): Promise<Array<{
    period: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
  }>> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);

    const campaigns = await this.db.campaign.findMany({
      where: {
        workspaceId,
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        messages: {
          select: {
            sentAt: true,
            deliveredAt: true,
            openedAt: true,
            clickedAt: true,
            bouncedAt: true,
          },
        },
      },
    });

    const timeSeries: Record<string, {
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
      bounced: number;
    }> = {};

    campaigns.forEach((campaign: { messages?: Array<{ sentAt: Date | null; deliveredAt: Date | null; openedAt: Date | null; clickedAt: Date | null; bouncedAt: Date | null }> }) => {
      campaign.messages?.forEach((message: { sentAt: Date | null; deliveredAt: Date | null; openedAt: Date | null; clickedAt: Date | null; bouncedAt: Date | null }) => {
        if (!message.sentAt) return;

        const date = new Date(message.sentAt);
        let period: string;

        if (granularity === 'hourly') {
          period = date.toISOString().slice(0, 13) + ':00:00Z'; // YYYY-MM-DDTHH:00:00Z
        } else if (granularity === 'weekly') {
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay()); // Start of week (Sunday)
          period = weekStart.toISOString().split('T')[0];
        } else {
          period = date.toISOString().split('T')[0]; // YYYY-MM-DD
        }

        if (!timeSeries[period]) {
          timeSeries[period] = { sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0 };
        }

        timeSeries[period].sent++;
        if (message.deliveredAt) timeSeries[period].delivered++;
        if (message.openedAt) timeSeries[period].opened++;
        if (message.clickedAt) timeSeries[period].clicked++;
        if (message.bouncedAt) timeSeries[period].bounced++;
      });
    });

    // Convert to array and sort by period
    return Object.entries(timeSeries)
      .map(([period, data]) => ({ period, ...data }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }

  /**
   * Get contact engagement analytics
   */
  async getContactEngagementAnalytics(workspaceId: string): Promise<{
    totalContacts: number;
    engagedContacts: number;
    activeContacts: number;
    inactiveContacts: number;
    engagementRate: number;
    topEngagedContacts: Array<{
      id: string;
      email?: string;
      phone?: string;
      opens: number;
      clicks: number;
      lastEngagedAt: Date | null;
    }>;
  }> {
    const contacts = await this.db.contact.findMany({
      where: { workspaceId },
      include: {
        messages: {
          select: {
            openedAt: true,
            clickedAt: true,
            sentAt: true,
          },
        },
      },
    });

    let engagedContacts = 0;
    let activeContacts = 0;
    const contactEngagement: Array<{
      id: string;
      email?: string;
      phone?: string;
      opens: number;
      clicks: number;
      lastEngagedAt: Date | null;
    }> = [];

    contacts.forEach((contact: { id: string; email?: string | null; phone?: string | null; messages?: Array<{ openedAt: Date | null; clickedAt: Date | null }> }) => {
      const messages = contact.messages || [];
      const opens = messages.filter((m: { openedAt: Date | null }) => m.openedAt !== null).length;
      const clicks = messages.filter((m: { clickedAt: Date | null }) => m.clickedAt !== null).length;
      const lastEngaged = messages
        .map((m: { openedAt: Date | null; clickedAt: Date | null }) => m.openedAt || m.clickedAt)
        .filter((d): d is Date => d !== null)
        .sort((a: Date, b: Date) => b.getTime() - a.getTime())[0] || null;

      if (opens > 0 || clicks > 0) {
        engagedContacts++;
      }

      // Active = engaged in last 30 days
      if (lastEngaged && lastEngaged > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
        activeContacts++;
      }

      contactEngagement.push({
        id: contact.id,
        email: contact.email || undefined,
        phone: contact.phone || undefined,
        opens,
        clicks,
        lastEngagedAt: lastEngaged,
      });
    });

    const engagementRate = contacts.length > 0 ? (engagedContacts / contacts.length) * 100 : 0;

    const topEngagedContacts = contactEngagement
      .sort((a, b) => (b.opens + b.clicks) - (a.opens + a.clicks))
      .slice(0, 10);

    return {
      totalContacts: contacts.length,
      engagedContacts,
      activeContacts,
      inactiveContacts: contacts.length - activeContacts,
      engagementRate: Math.round(engagementRate * 100) / 100,
      topEngagedContacts,
    };
  }

  /**
   * Helper: Create empty metrics object
   */
  private createEmptyMetrics(): CampaignMetrics {
    return {
      sent: 0,
      delivered: 0,
      opened: 0,
      clicked: 0,
      bounced: 0,
      complained: 0,
      failed: 0,
      deliveryRate: 0,
      openRate: 0,
      clickRate: 0,
      bounceRate: 0,
      complaintRate: 0,
    };
  }

  /**
   * Helper: Generate trends data
   */
  private generateTrends(
    campaigns: any[],
    startDate: Date,
    endDate: Date,
  ): Array<{
    date: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
  }> {
    const trends: Record<string, {
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
    }> = {};

    campaigns.forEach((campaign) => {
      const messages = campaign.messages || [];
      messages.forEach((message: any) => {
        if (!message.sentAt) return;

        const date = new Date(message.sentAt).toISOString().split('T')[0];
        if (!trends[date]) {
          trends[date] = { sent: 0, delivered: 0, opened: 0, clicked: 0 };
        }

        trends[date].sent++;
        if (message.deliveredAt) trends[date].delivered++;
        if (message.openedAt) trends[date].opened++;
        if (message.clickedAt) trends[date].clicked++;
      });
    });

    // Fill in missing dates
    const result: Array<{
      date: string;
      sent: number;
      delivered: number;
      opened: number;
      clicked: number;
    }> = [];

    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      result.push({
        date: dateStr,
        ...(trends[dateStr] || { sent: 0, delivered: 0, opened: 0, clicked: 0 }),
      });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return result;
  }

  /**
   * Export analytics report
   */
  async exportReport(
    workspaceId: string,
    format: 'csv' | 'json' | 'pdf',
    timeRange?: TimeRange,
  ): Promise<string | any> {
    const analytics = await this.getWorkspaceAnalytics(workspaceId, timeRange);

    if (format === 'json') {
      return analytics;
    }

    if (format === 'pdf') {
      // Generate HTML report (can be converted to PDF using browser print or puppeteer)
      return this.generateHtmlReport(analytics, timeRange);
    }

    // Generate CSV
    const csvRows: string[] = [];

    // Header
    csvRows.push('VIZIQO Analytics Report');
    csvRows.push(`Generated: ${new Date().toISOString()}`);
    csvRows.push('');

    // Overview Section
    csvRows.push('OVERVIEW');
    csvRows.push('Metric,Value');
    csvRows.push(`Total Campaigns,${analytics.overview.totalCampaigns}`);
    csvRows.push(`Total Sent,${analytics.overview.totalSent}`);
    csvRows.push(`Total Delivered,${analytics.overview.totalDelivered}`);
    csvRows.push(`Total Opened,${analytics.overview.totalOpened}`);
    csvRows.push(`Total Clicked,${analytics.overview.totalClicked}`);
    csvRows.push(`Total Bounced,${analytics.overview.totalBounced}`);
    csvRows.push(`Total Complained,${analytics.overview.totalComplained}`);
    csvRows.push(`Average Delivery Rate,${analytics.overview.averageDeliveryRate.toFixed(2)}%`);
    csvRows.push(`Average Open Rate,${analytics.overview.averageOpenRate.toFixed(2)}%`);
    csvRows.push(`Average Click Rate,${analytics.overview.averageClickRate.toFixed(2)}%`);
    csvRows.push('');

    // Channel Breakdown
    csvRows.push('CHANNEL BREAKDOWN');
    csvRows.push('Channel,Metric,Value');
    
    if (analytics.byChannel.email) {
      const email = analytics.byChannel.email;
      csvRows.push('Email,Sent,' + email.sent);
      csvRows.push('Email,Delivered,' + email.delivered);
      csvRows.push('Email,Opened,' + email.opened);
      csvRows.push('Email,Clicked,' + email.clicked);
      csvRows.push('Email,Delivery Rate,' + email.deliveryRate.toFixed(2) + '%');
      csvRows.push('Email,Open Rate,' + email.openRate.toFixed(2) + '%');
      csvRows.push('Email,Click Rate,' + email.clickRate.toFixed(2) + '%');
    }

    if (analytics.byChannel.sms) {
      const sms = analytics.byChannel.sms;
      csvRows.push('SMS,Sent,' + sms.sent);
      csvRows.push('SMS,Delivered,' + sms.delivered);
      csvRows.push('SMS,Delivery Rate,' + sms.deliveryRate.toFixed(2) + '%');
    }

    if (analytics.byChannel.whatsapp) {
      const wa = analytics.byChannel.whatsapp;
      csvRows.push('WhatsApp,Sent,' + wa.sent);
      csvRows.push('WhatsApp,Delivered,' + wa.delivered);
      csvRows.push('WhatsApp,Delivery Rate,' + wa.deliveryRate.toFixed(2) + '%');
    }

    csvRows.push('');

    // Top Campaigns
    if (analytics.topCampaigns.length > 0) {
      csvRows.push('TOP CAMPAIGNS');
      csvRows.push('Campaign Name,Channel,Sent,Open Rate,Click Rate');
      analytics.topCampaigns.forEach((campaign) => {
        csvRows.push(
          `"${campaign.name}",${campaign.channel},${campaign.sent},${campaign.openRate.toFixed(2)}%,${campaign.clickRate.toFixed(2)}%`
        );
      });
      csvRows.push('');
    }

    // Trends
    if (analytics.trends.length > 0) {
      csvRows.push('DAILY TRENDS');
      csvRows.push('Date,Sent,Delivered,Opened,Clicked');
      analytics.trends.forEach((trend) => {
        csvRows.push(`${trend.date},${trend.sent},${trend.delivered},${trend.opened},${trend.clicked}`);
      });
    }

    return csvRows.join('\n');
  }

  /**
   * Generate HTML report (for PDF conversion)
   */
  private generateHtmlReport(analytics: WorkspaceAnalytics, timeRange?: TimeRange): string {
    const dateRange = timeRange
      ? `${timeRange.startDate.toLocaleDateString()} - ${timeRange.endDate.toLocaleDateString()}`
      : 'Last 30 days';

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>VIZIQO Analytics Report</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 40px;
      color: #333;
    }
    h1 {
      color: #1a1a1a;
      border-bottom: 3px solid #3b82f6;
      padding-bottom: 10px;
    }
    h2 {
      color: #4b5563;
      margin-top: 30px;
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }
    th, td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #e5e7eb;
    }
    th {
      background-color: #f3f4f6;
      font-weight: bold;
    }
    .metric-card {
      display: inline-block;
      margin: 10px;
      padding: 20px;
      background: #f9fafb;
      border-radius: 8px;
      min-width: 200px;
    }
    .metric-value {
      font-size: 32px;
      font-weight: bold;
      color: #3b82f6;
    }
    .metric-label {
      font-size: 14px;
      color: #6b7280;
      margin-top: 5px;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      color: #6b7280;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <h1>VIZIQO Analytics Report</h1>
  <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
  <p><strong>Date Range:</strong> ${dateRange}</p>

  <h2>Overview Metrics</h2>
  <div>
    <div class="metric-card">
      <div class="metric-value">${analytics.overview.totalCampaigns}</div>
      <div class="metric-label">Total Campaigns</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${analytics.overview.totalSent.toLocaleString()}</div>
      <div class="metric-label">Total Sent</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${analytics.overview.averageDeliveryRate.toFixed(1)}%</div>
      <div class="metric-label">Delivery Rate</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${analytics.overview.averageOpenRate.toFixed(1)}%</div>
      <div class="metric-label">Open Rate</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${analytics.overview.averageClickRate.toFixed(1)}%</div>
      <div class="metric-label">Click Rate</div>
    </div>
  </div>

  <h2>Channel Breakdown</h2>
  <table>
    <thead>
      <tr>
        <th>Channel</th>
        <th>Sent</th>
        <th>Delivered</th>
        <th>Opened</th>
        <th>Clicked</th>
        <th>Delivery Rate</th>
        <th>Open Rate</th>
        <th>Click Rate</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Email</td>
        <td>${analytics.byChannel.email.sent.toLocaleString()}</td>
        <td>${analytics.byChannel.email.delivered.toLocaleString()}</td>
        <td>${analytics.byChannel.email.opened.toLocaleString()}</td>
        <td>${analytics.byChannel.email.clicked.toLocaleString()}</td>
        <td>${analytics.byChannel.email.deliveryRate.toFixed(2)}%</td>
        <td>${analytics.byChannel.email.openRate.toFixed(2)}%</td>
        <td>${analytics.byChannel.email.clickRate.toFixed(2)}%</td>
      </tr>
      ${analytics.byChannel.sms ? `
      <tr>
        <td>SMS</td>
        <td>${analytics.byChannel.sms.sent.toLocaleString()}</td>
        <td>${analytics.byChannel.sms.delivered.toLocaleString()}</td>
        <td>-</td>
        <td>-</td>
        <td>${analytics.byChannel.sms.deliveryRate.toFixed(2)}%</td>
        <td>-</td>
        <td>-</td>
      </tr>
      ` : ''}
      ${analytics.byChannel.whatsapp ? `
      <tr>
        <td>WhatsApp</td>
        <td>${analytics.byChannel.whatsapp.sent.toLocaleString()}</td>
        <td>${analytics.byChannel.whatsapp.delivered.toLocaleString()}</td>
        <td>-</td>
        <td>-</td>
        <td>${analytics.byChannel.whatsapp.deliveryRate.toFixed(2)}%</td>
        <td>-</td>
        <td>-</td>
      </tr>
      ` : ''}
    </tbody>
  </table>

  ${analytics.topCampaigns.length > 0 ? `
  <h2>Top Performing Campaigns</h2>
  <table>
    <thead>
      <tr>
        <th>Campaign Name</th>
        <th>Channel</th>
        <th>Sent</th>
        <th>Open Rate</th>
        <th>Click Rate</th>
      </tr>
    </thead>
    <tbody>
      ${analytics.topCampaigns.map((campaign) => `
      <tr>
        <td>${campaign.name}</td>
        <td>${campaign.channel}</td>
        <td>${campaign.sent.toLocaleString()}</td>
        <td>${campaign.openRate.toFixed(2)}%</td>
        <td>${campaign.clickRate.toFixed(2)}%</td>
      </tr>
      `).join('')}
    </tbody>
  </table>
  ` : ''}

  <div class="footer">
    <p>This report was generated by VIZIQO Analytics on ${new Date().toLocaleString()}</p>
    <p>For questions or support, contact your workspace administrator.</p>
  </div>
</body>
</html>
    `.trim();
  }
}

