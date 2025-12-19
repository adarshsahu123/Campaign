'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  MessageSquare,
  MessageCircle,
  TrendingUp,
  TrendingDown,
  Users,
  Send,
  BarChart3,
  ArrowUpRight,
  Sparkles,
  Zap,
  Target,
  Clock,
  Loader2,
} from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatNumber, formatPercentage } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { handleError } from '@/lib/error-handler';
import { LoadingErrorState } from '@/components/loading-error-state';
import { logger } from '@/lib/logger';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

// Mock data
const stats = [
  {
    label: 'Total Contacts',
    value: 24532,
    change: 12.5,
    trend: 'up',
    icon: Users,
    color: 'primary',
  },
  {
    label: 'Campaigns Sent',
    value: 156,
    change: 8.2,
    trend: 'up',
    icon: Send,
    color: 'purple-500',
  },
  {
    label: 'Delivery Rate',
    value: 98.5,
    change: 0.3,
    trend: 'up',
    icon: Target,
    color: 'emerald-500',
    isPercentage: true,
  },
  {
    label: 'Avg. Open Rate',
    value: 42.8,
    change: -2.1,
    trend: 'down',
    icon: BarChart3,
    color: 'amber-500',
    isPercentage: true,
  },
];

const channelStats = [
  {
    channel: 'Email',
    icon: Mail,
    color: 'email',
    sent: 45230,
    delivered: 44180,
    opened: 18920,
    clicked: 4521,
  },
  {
    channel: 'SMS',
    icon: MessageSquare,
    color: 'sms',
    sent: 12450,
    delivered: 12100,
    opened: null,
    clicked: null,
  },
  {
    channel: 'WhatsApp',
    icon: MessageCircle,
    color: 'whatsapp',
    sent: 8920,
    delivered: 8750,
    opened: 7840,
    clicked: 2130,
  },
];

const recentCampaigns = [
  {
    id: 1,
    name: 'Diwali Sale Announcement',
    channel: 'email',
    status: 'sent',
    sent: 15420,
    openRate: 45.2,
    clickRate: 12.8,
    sentAt: '2 hours ago',
  },
  {
    id: 2,
    name: 'Flash Sale Reminder',
    channel: 'whatsapp',
    status: 'sent',
    sent: 8920,
    openRate: 89.4,
    clickRate: 24.1,
    sentAt: '5 hours ago',
  },
  {
    id: 3,
    name: 'Order Confirmation',
    channel: 'sms',
    status: 'sending',
    sent: 2340,
    openRate: null,
    clickRate: null,
    sentAt: 'In progress',
  },
  {
    id: 4,
    name: 'Welcome Series - Day 1',
    channel: 'email',
    status: 'scheduled',
    sent: 0,
    openRate: null,
    clickRate: null,
    sentAt: 'Tomorrow, 10:00 AM',
  },
];

const quickActions = [
  {
    label: 'Create Campaign',
    icon: Send,
    color: 'from-primary to-purple-600',
    href: '/campaigns/new',
  },
  {
    label: 'Import Contacts',
    icon: Users,
    color: 'from-emerald-500 to-teal-600',
    href: '/contacts/import',
  },
  {
    label: 'Build Automation',
    icon: Zap,
    color: 'from-amber-500 to-orange-600',
    href: '/automation/new',
  },
  {
    label: 'AI Assistant',
    icon: Sparkles,
    color: 'from-pink-500 to-rose-600',
    href: '/ai',
  },
];

export default function DashboardPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id;
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!workspaceId) {
        logger.log('[Dashboard] No workspaceId available');
        setLoading(false);
        return;
      }

      try {
        logger.log('[Dashboard] Fetching data for workspace:', workspaceId);
        setLoading(true);
        
        // Fetch data in parallel
        const [campaignStatsRes, contactStatsRes, recentCampaignsRes] = await Promise.all([
          api.get(`/campaigns/stats?workspaceId=${workspaceId}`),
          api.get(`/contacts/stats?workspaceId=${workspaceId}`),
          api.get(`/campaigns?workspaceId=${workspaceId}&limit=4&sortBy=createdAt&sortOrder=desc`),
        ]);

        logger.log('[Dashboard] Data fetched successfully:', {
          campaignStats: campaignStatsRes,
          contactStats: contactStatsRes,
          recentCampaigns: (recentCampaignsRes as any).data,
        });

        setDashboardData({
          campaignStats: campaignStatsRes,
          contactStats: contactStatsRes,
          recentCampaigns: (recentCampaignsRes as any).data || [],
        });
      } catch (error) {
        logger.error('[Dashboard] Failed to fetch dashboard data:', error);
        // Handle error gracefully with user-friendly message
        handleError(error, {
          title: 'Failed to load dashboard',
          showToast: true,
        });
        // Set empty state to prevent crash
        setDashboardData({
          campaignStats: null,
          contactStats: null,
          recentCampaigns: [],
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [workspaceId]);

  if (loading) {
    return (
      <>
        <Header
          title="Dashboard"
          description="Welcome back! Here's your marketing overview."
        />
        <LoadingSpinner message="Loading dashboard..." className="min-h-[400px]" />
      </>
    );
  }

  if (!workspaceId) {
    return (
      <>
        <Header
          title="Dashboard"
          description="Welcome back! Here's your marketing overview."
        />
        <div className="p-6">
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">No workspace selected. Please log in again.</p>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  if (!dashboardData) {
    return (
      <>
        <Header
          title="Dashboard"
          description="Welcome back! Here's your marketing overview."
        />
        <div className="p-6">
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">Failed to load dashboard data</p>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  const { campaignStats, contactStats, recentCampaigns } = dashboardData;

  // Calculate delivery and open rates
  const deliveryRate = campaignStats?.totalSent > 0 
    ? (campaignStats.totalDelivered / campaignStats.totalSent) * 100 
    : 0;
  const openRate = campaignStats?.totalDelivered > 0 
    ? (campaignStats.totalOpened / campaignStats.totalDelivered) * 100 
    : 0;

  // Calculate trends from available data (simplified - full historical comparison would require additional API endpoint)
  const stats = [
    {
      label: 'Total Contacts',
      value: contactStats?.total || 0,
      change: contactStats?.total ? null : null, // Historical comparison requires additional API endpoint
      trend: 'up' as const,
      icon: Users,
      color: 'primary',
    },
    {
      label: 'Campaigns Sent',
      value: campaignStats?.totalCampaigns || 0,
      change: campaignStats?.totalCampaigns ? null : null, // Historical comparison requires additional API endpoint
      trend: 'up' as const,
      icon: Send,
      color: 'purple-500',
    },
    {
      label: 'Delivery Rate',
      value: deliveryRate,
      change: deliveryRate > 0 ? null : null, // Historical comparison requires additional API endpoint
      trend: deliveryRate >= 95 ? 'up' as const : 'down' as const,
      icon: Target,
      color: 'emerald-500',
      isPercentage: true,
    },
    {
      label: 'Avg. Open Rate',
      value: openRate,
      change: openRate > 0 ? null : null, // Historical comparison requires additional API endpoint
      trend: openRate >= 40 ? 'up' as const : 'down' as const,
      icon: BarChart3,
      color: 'amber-500',
      isPercentage: true,
    },
  ];

  const channelStats = [
    {
      channel: 'Email',
      icon: Mail,
      color: 'email',
      sent: campaignStats?.totalSent || 0,
      delivered: campaignStats?.totalDelivered || 0,
      opened: campaignStats?.totalOpened || 0,
      clicked: campaignStats?.totalClicked || 0,
    },
    {
      channel: 'SMS',
      icon: MessageSquare,
      color: 'sms',
      sent: campaignStats?.smsSent || 0,
      delivered: campaignStats?.smsDelivered || 0,
      opened: null,
      clicked: null,
    },
    {
      channel: 'WhatsApp',
      icon: MessageCircle,
      color: 'whatsapp',
      sent: campaignStats?.whatsappSent || 0,
      delivered: campaignStats?.whatsappDelivered || 0,
      opened: campaignStats?.whatsappOpened || 0,
      clicked: campaignStats?.whatsappClicked || 0,
    },
  ];
  return (
    <>
      <Header
        title="Dashboard"
        description="Welcome back! Here's your marketing overview."
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="p-4 sm:p-6 space-y-4 sm:space-y-6"
      >
        {/* Stats Grid */}
        <div className="dashboard-grid">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            const isUp = stat.trend === 'up';

            return (
              <motion.div key={stat.label} variants={itemVariants}>
                <Card className="stat-card hover:shadow-xl hover:shadow-primary/5">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">
                          {stat.label}
                        </p>
                        <p className="metric-value">
                          {stat.isPercentage
                            ? formatPercentage(stat.value)
                            : formatNumber(stat.value)}
                        </p>
                      </div>
                      <div
                        className={`w-12 h-12 rounded-2xl bg-${stat.color}/10 flex items-center justify-center`}
                      >
                        <Icon className={`w-6 h-6 text-${stat.color}`} />
                      </div>
                    </div>
                    {stat.change !== null && (
                      <div className="flex items-center gap-1 mt-4">
                        {isUp ? (
                          <TrendingUp className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-destructive" />
                        )}
                        <span
                          className={`text-sm font-medium ${
                            isUp ? 'text-emerald-500' : 'text-destructive'
                          }`}
                        >
                          {isUp ? '+' : ''}
                          {stat.change}%
                        </span>
                        <span className="text-sm text-muted-foreground">
                          vs last month
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Channel Performance */}
          <motion.div variants={itemVariants} className="lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Channel Performance</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => router.push('/campaigns')}>
                  View All
                  <ArrowUpRight className="w-4 h-4 ml-1" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {channelStats.map((channel) => {
                    const Icon = channel.icon;
                    const deliveryRate =
                      (channel.delivered / channel.sent) * 100;

                    return (
                      <div
                        key={channel.channel}
                        className="flex items-center gap-4"
                      >
                        <div
                          className={`w-12 h-12 rounded-xl bg-${channel.color}/10 flex items-center justify-center shrink-0`}
                        >
                          <Icon className={`w-6 h-6 text-${channel.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-medium">{channel.channel}</span>
                            <span className="text-sm text-muted-foreground">
                              {formatNumber(channel.sent)} sent
                            </span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className={`h-full bg-${channel.color} rounded-full transition-all duration-500`}
                              style={{ width: `${deliveryRate}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                            <span>
                              {formatPercentage(deliveryRate)} delivered
                            </span>
                            {channel.opened && (
                              <span>
                                {formatPercentage(
                                  (channel.opened / channel.delivered) * 100
                                )}{' '}
                                opened
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Quick Actions */}
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  {quickActions.map((action) => {
                    const Icon = action.icon;

                    return (
                      <button
                        key={action.label}
                        onClick={() => router.push(action.href)}
                        className="group p-4 rounded-xl bg-muted/50 hover:bg-muted transition-all duration-300 text-left"
                      >
                        <div
                          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300`}
                        >
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-sm font-medium">
                          {action.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Recent Campaigns */}
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Campaigns</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => router.push('/campaigns')}>
                View All
                <ArrowUpRight className="w-4 h-4 ml-1" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-muted-foreground">
                      <th className="pb-4 font-medium">Campaign</th>
                      <th className="pb-4 font-medium">Channel</th>
                      <th className="pb-4 font-medium">Status</th>
                      <th className="pb-4 font-medium text-right">Sent</th>
                      <th className="pb-4 font-medium text-right">Open Rate</th>
                      <th className="pb-4 font-medium text-right">Click Rate</th>
                      <th className="pb-4 font-medium text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentCampaigns.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-muted-foreground">
                          No campaigns yet. Create your first campaign to get started!
                        </td>
                      </tr>
                    ) : (
                      recentCampaigns.map((campaign: any) => {
                        const deliveryRate = campaign.totalRecipients > 0
                          ? (campaign.delivered / campaign.totalRecipients) * 100
                          : 0;
                        const openRate = campaign.delivered > 0
                          ? (campaign.opened / campaign.delivered) * 100
                          : 0;
                        const clickRate = campaign.delivered > 0
                          ? (campaign.clicked / campaign.delivered) * 100
                          : 0;

                        return (
                          <tr
                            key={campaign.id}
                            className="table-row-hover cursor-pointer"
                            onClick={() => router.push(`/campaigns/${campaign.id}`)}
                          >
                            <td className="py-4 max-w-xs">
                              <span className="font-medium truncate block">{campaign.name}</span>
                            </td>
                            <td className="py-4">
                              <Badge variant={campaign.channel.toLowerCase() as 'email' | 'sms' | 'whatsapp'}>
                                {campaign.channel}
                              </Badge>
                            </td>
                            <td className="py-4">
                              <Badge
                                variant={
                                  campaign.status === 'SENT' || campaign.status === 'COMPLETED'
                                    ? 'success'
                                    : campaign.status === 'SENDING'
                                    ? 'warning'
                                    : campaign.status === 'SCHEDULED'
                                    ? 'secondary'
                                    : 'default'
                                }
                              >
                                {campaign.status.toLowerCase()}
                              </Badge>
                            </td>
                            <td className="py-4 text-right">
                              {formatNumber(campaign.totalRecipients || 0)}
                            </td>
                            <td className="py-4 text-right">
                              {campaign.delivered > 0 ? formatPercentage(openRate) : '-'}
                            </td>
                            <td className="py-4 text-right">
                              {campaign.delivered > 0 ? formatPercentage(clickRate) : '-'}
                            </td>
                            <td className="py-4 text-right text-muted-foreground">
                              <div className="flex items-center justify-end gap-1">
                                <Clock className="w-3 h-3" />
                                {campaign.sentAt 
                                  ? formatDistanceToNow(new Date(campaign.sentAt), { addSuffix: true })
                                  : campaign.scheduleAt
                                  ? `Scheduled for ${new Date(campaign.scheduleAt).toLocaleDateString()}`
                                  : formatDistanceToNow(new Date(campaign.createdAt), { addSuffix: true })
                                }
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </>
  );
}

