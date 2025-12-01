'use client';

import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Mail,
  MessageSquare,
  MessageCircle,
  Send,
  CheckCircle2,
  Eye,
  MousePointerClick,
  AlertCircle,
  TrendingUp,
  Calendar,
  Users,
  BarChart3,
  ExternalLink,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { formatNumber, formatDate, formatPercentage } from '@/lib/utils';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

const channelIcons = {
  EMAIL: Mail,
  SMS: MessageSquare,
  WHATSAPP: MessageCircle,
};

const channelColors = {
  EMAIL: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  SMS: 'bg-green-500/10 text-green-500 border-green-500/20',
  WHATSAPP: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
};

const statusColors = {
  DRAFT: 'bg-muted text-muted-foreground',
  SCHEDULED: 'bg-blue-500/10 text-blue-500',
  SENDING: 'bg-yellow-500/10 text-yellow-500',
  SENT: 'bg-emerald-500/10 text-emerald-500',
  PAUSED: 'bg-orange-500/10 text-orange-500',
  CANCELLED: 'bg-destructive/10 text-destructive',
};

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { workspace } = useAuthStore();
  const campaignId = params.id as string;

  // Fetch campaign details
  const { data: campaign, isLoading: isLoadingCampaign } = useQuery({
    queryKey: ['campaign', campaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${campaignId}?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!campaignId,
  });

  // Fetch analytics
  const { data: analytics, isLoading: isLoadingAnalytics } = useQuery({
    queryKey: ['campaign-analytics', campaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${campaignId}/analytics?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!campaignId,
  });

  if (isLoadingCampaign || isLoadingAnalytics) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-muted-foreground">Campaign not found</p>
        <Button onClick={() => router.push('/campaigns')} className="mt-4">
          Back to Campaigns
        </Button>
      </div>
    );
  }

  const ChannelIcon = channelIcons[campaign.channel as keyof typeof channelIcons] || Mail;
  const metrics = analytics?.metrics || {
    sent: 0,
    delivered: 0,
    opened: 0,
    clicked: 0,
    bounced: 0,
    complained: 0,
    deliveryRate: 0,
    openRate: 0,
    clickRate: 0,
    bounceRate: 0,
  };

  const timeline = analytics?.timeline || [];
  const messageStatus = analytics?.messageStatus || {
    queued: 0,
    sending: 0,
    sent: 0,
    delivered: 0,
    opened: 0,
    clicked: 0,
    bounced: 0,
    failed: 0,
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <Button
            variant="ghost"
            onClick={() => router.push('/campaigns')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Campaigns
          </Button>

          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold">{campaign.name}</h1>
                <Badge className={statusColors[campaign.status as keyof typeof statusColors]}>
                  {campaign.status}
                </Badge>
                <Badge className={channelColors[campaign.channel as keyof typeof channelColors]}>
                  <ChannelIcon className="w-3 h-3 mr-1" />
                  {campaign.channel}
                </Badge>
              </div>
              {campaign.subject && (
                <p className="text-muted-foreground text-lg">{campaign.subject}</p>
              )}
              <div className="flex items-center gap-4 mt-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  Created {formatDate(campaign.createdAt)}
                </div>
                {campaign.scheduleAt && (
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    Scheduled {formatDate(campaign.scheduleAt)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Key Metrics */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
        >
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Sent</p>
                  <p className="text-2xl font-bold">{formatNumber(metrics.sent)}</p>
                </div>
                <Send className="w-8 h-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Delivered</p>
                  <p className="text-2xl font-bold">{formatNumber(metrics.delivered)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatPercentage(metrics.deliveryRate)}% rate
                  </p>
                </div>
                <CheckCircle2 className="w-8 h-8 text-emerald-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Opened</p>
                  <p className="text-2xl font-bold">{formatNumber(metrics.opened)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatPercentage(metrics.openRate)}% rate
                  </p>
                </div>
                <Eye className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Clicked</p>
                  <p className="text-2xl font-bold">{formatNumber(metrics.clicked)}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatPercentage(metrics.clickRate)}% rate
                  </p>
                </div>
                <MousePointerClick className="w-8 h-8 text-purple-500" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="messages">Messages</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Campaign Info */}
              <Card>
                <CardHeader>
                  <CardTitle>Campaign Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Channel</p>
                    <p className="font-medium">{campaign.channel}</p>
                  </div>
                  {campaign.segment && (
                    <div>
                      <p className="text-sm text-muted-foreground">Segment</p>
                      <p className="font-medium">{campaign.segment.name}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-muted-foreground">Total Recipients</p>
                    <p className="font-medium">{formatNumber(campaign.totalRecipients || 0)}</p>
                  </div>
                  {campaign.scheduleAt && (
                    <div>
                      <p className="text-sm text-muted-foreground">Scheduled At</p>
                      <p className="font-medium">{formatDate(campaign.scheduleAt)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Message Status */}
              <Card>
                <CardHeader>
                  <CardTitle>Message Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Queued</span>
                      <span className="font-medium">{messageStatus.queued}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Sending</span>
                      <span className="font-medium">{messageStatus.sending}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Sent</span>
                      <span className="font-medium">{messageStatus.sent}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Delivered</span>
                      <span className="font-medium text-emerald-500">{messageStatus.delivered}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Opened</span>
                      <span className="font-medium text-blue-500">{messageStatus.opened}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Clicked</span>
                      <span className="font-medium text-purple-500">{messageStatus.clicked}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Bounced</span>
                      <span className="font-medium text-destructive">{messageStatus.bounced}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Failed</span>
                      <span className="font-medium text-destructive">{messageStatus.failed}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-4">
            {/* Timeline Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Performance Timeline</CardTitle>
                <CardDescription>Last 7 days</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="sent" stroke="#8884d8" name="Sent" />
                    <Line type="monotone" dataKey="delivered" stroke="#82ca9d" name="Delivered" />
                    <Line type="monotone" dataKey="opened" stroke="#3b82f6" name="Opened" />
                    <Line type="monotone" dataKey="clicked" stroke="#a855f7" name="Clicked" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Top Links */}
            {analytics?.topLinks && analytics.topLinks.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Top Clicked Links</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {analytics.topLinks.map((link: any, index: number) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 rounded-lg border"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <ExternalLink className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm truncate">{link.url}</span>
                        </div>
                        <span className="font-medium">{link.clicks} clicks</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="messages" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Message Status Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={[
                    { name: 'Queued', value: messageStatus.queued },
                    { name: 'Sending', value: messageStatus.sending },
                    { name: 'Sent', value: messageStatus.sent },
                    { name: 'Delivered', value: messageStatus.delivered },
                    { name: 'Opened', value: messageStatus.opened },
                    { name: 'Clicked', value: messageStatus.clicked },
                    { name: 'Bounced', value: messageStatus.bounced },
                    { name: 'Failed', value: messageStatus.failed },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#8884d8" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

