'use client';

import { useState } from 'react';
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
  Copy,
  RefreshCw,
  Edit,
  Download,
  FileText,
  X,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
import { toast } from '@/hooks/use-toast';

// Type Definitions
interface Campaign {
  id: string;
  name: string;
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP';
  status: 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'PAUSED' | 'CANCELLED';
  subject?: string;
  content: any;
  createdAt: string;
  scheduleAt?: string;
  sentAt?: string;
  totalRecipients: number;
  segment?: { id: string; name: string };
}

interface CampaignAnalytics {
  metrics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
    complained: number;
    failed: number;
    pending: number;
    deliveryRate?: number;
    openRate?: number;
    clickRate?: number;
    bounceRate?: number;
  };
  timeline: Array<{
    date: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
  }>;
  messageStatus: Array<{
    status: string;
    count: number;
  }> | {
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
}

interface RecipientsData {
  data: Array<{
    id: string;
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    status: string;
    sentAt?: string;
    deliveredAt?: string;
    openedAt?: string;
    clickedAt?: string;
    failedAt?: string;
  }>;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface PreviewData {
  subject?: string;
  content: {
    html?: string;
    text?: string;
  };
}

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

const statusBadgeColors = {
  QUEUED: 'bg-muted text-muted-foreground',
  SENDING: 'bg-yellow-500/10 text-yellow-500',
  SENT: 'bg-blue-500/10 text-blue-500',
  DELIVERED: 'bg-emerald-500/10 text-emerald-500',
  OPENED: 'bg-purple-500/10 text-purple-500',
  CLICKED: 'bg-pink-500/10 text-pink-500',
  BOUNCED: 'bg-destructive/10 text-destructive',
  FAILED: 'bg-destructive/10 text-destructive',
};

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { workspace } = useAuthStore();
  const queryClient = useQueryClient();
  const campaignId = params.id as string;
  
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [recipientPage, setRecipientPage] = useState(1);
  const [recipientStatus, setRecipientStatus] = useState<string>('');
  const [recipientSearch, setRecipientSearch] = useState('');

  // Fetch campaign details
  const { data: campaign, isLoading: isLoadingCampaign } = useQuery<Campaign>({
    queryKey: ['campaign', campaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${campaignId}?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!campaignId,
  });

  // Fetch analytics
  const { data: analytics, isLoading: isLoadingAnalytics } = useQuery<CampaignAnalytics>({
    queryKey: ['campaign-analytics', campaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${campaignId}/analytics?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!campaignId,
  });

  // Fetch recipients
  const { data: recipientsData, isLoading: isLoadingRecipients } = useQuery<RecipientsData>({
    queryKey: ['campaign-recipients', campaignId, workspace?.id, recipientPage, recipientStatus, recipientSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        page: recipientPage.toString(),
        limit: '50',
        ...(recipientStatus && { status: recipientStatus }),
        ...(recipientSearch && { search: recipientSearch }),
      });
      return api.get(`/campaigns/${campaignId}/recipients?${params}`);
    },
    enabled: !!workspace?.id && !!campaignId,
  });

  // Fetch preview
  const { data: preview } = useQuery<PreviewData>({
    queryKey: ['campaign-preview', campaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${campaignId}/preview?workspaceId=${workspace?.id}`);
    },
    enabled: showPreviewModal && !!workspace?.id && !!campaignId,
  });

  // Duplicate mutation
  const duplicateMutation = useMutation({
    mutationFn: async (campaignId: string) => {
      return api.post(`/campaigns/${campaignId}/duplicate?workspaceId=${workspace?.id}`, {});
    },
    onSuccess: (data: any) => {
      toast({
        title: 'Success',
        description: 'Campaign duplicated successfully!',
      });
      router.push(`/campaigns/${data.id}`);
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to duplicate campaign',
        variant: 'destructive',
      });
    },
  });

  // Export mutation
  const exportMutation = useMutation({
    mutationFn: async (campaignId: string) => {
      return api.get(`/campaigns/${campaignId}/export?workspaceId=${workspace?.id}&format=csv`);
    },
    onSuccess: (data: any) => {
      // Create a download link
      const blob = new Blob([data.content], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.filename;
      a.click();
      window.URL.revokeObjectURL(url);
      toast({
        title: 'Success',
        description: 'Report exported successfully!',
      });
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to export report',
        variant: 'destructive',
      });
    },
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

  const recipients = recipientsData?.data || [];
  const recipientsPagination = recipientsData?.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 };

  return (
    <div className="min-h-screen bg-background">
      <Header title="Campaign Details" />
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

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {campaign.status === 'DRAFT' && (
                <Button
                  variant="outline"
                  onClick={() => router.push(`/campaigns/new?edit=${campaign.id}`)}
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit
                </Button>
              )}
              
              {campaign.channel === 'EMAIL' && (
                <Button
                  variant="outline"
                  onClick={() => setShowPreviewModal(true)}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Preview
                </Button>
              )}

              <Button
                variant="outline"
                onClick={() => duplicateMutation.mutate(campaign.id)}
                disabled={duplicateMutation.isPending}
              >
                <Copy className="w-4 h-4 mr-2" />
                Duplicate
              </Button>

              <Button
                variant="outline"
                onClick={() => exportMutation.mutate(campaign.id)}
                disabled={exportMutation.isPending}
              >
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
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
                    {formatPercentage(metrics.deliveryRate ?? 0)}% rate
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
                    {formatPercentage(metrics.openRate ?? 0)}% rate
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
                    {formatPercentage(metrics.clickRate ?? 0)}% rate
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
            <TabsTrigger value="recipients">
              Recipients ({recipientsPagination.total})
            </TabsTrigger>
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
                    {!Array.isArray(messageStatus) ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Queued</span>
                          <span className="font-medium">{(messageStatus as any).queued ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Sending</span>
                          <span className="font-medium">{(messageStatus as any).sending ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Sent</span>
                          <span className="font-medium">{(messageStatus as any).sent ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Delivered</span>
                          <span className="font-medium text-emerald-500">{(messageStatus as any).delivered ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Opened</span>
                          <span className="font-medium text-blue-500">{(messageStatus as any).opened ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Clicked</span>
                          <span className="font-medium text-purple-500">{(messageStatus as any).clicked ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Bounced</span>
                          <span className="font-medium text-destructive">{(messageStatus as any).bounced ?? 0}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm">Failed</span>
                          <span className="font-medium text-destructive">{(messageStatus as any).failed ?? 0}</span>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">No status data available</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Bounce/Complaint Details */}
            {(metrics.bounced > 0 || metrics.complained > 0) && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-destructive" />
                    Delivery Issues
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {metrics.bounced > 0 && (
                      <div className="p-4 border rounded-lg border-destructive/20 bg-destructive/5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium">Bounces</span>
                          <span className="text-2xl font-bold text-destructive">{metrics.bounced}</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {formatPercentage(metrics.bounceRate ?? 0)}% bounce rate
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                          Check Recipients tab for details
                        </p>
                      </div>
                    )}
                    {metrics.complained > 0 && (
                      <div className="p-4 border rounded-lg border-destructive/20 bg-destructive/5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium">Complaints</span>
                          <span className="text-2xl font-bold text-destructive">{metrics.complained}</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Marked as spam
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                          Review content and sender reputation
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="recipients" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Campaign Recipients</CardTitle>
                <CardDescription>
                  View all recipients and their delivery status
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Filters */}
                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <Button
                    variant={recipientStatus === '' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRecipientStatus('')}
                  >
                    All
                  </Button>
                  <Button
                    variant={recipientStatus === 'DELIVERED' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRecipientStatus('DELIVERED')}
                  >
                    Delivered
                  </Button>
                  <Button
                    variant={recipientStatus === 'OPENED' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRecipientStatus('OPENED')}
                  >
                    Opened
                  </Button>
                  <Button
                    variant={recipientStatus === 'CLICKED' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRecipientStatus('CLICKED')}
                  >
                    Clicked
                  </Button>
                  <Button
                    variant={recipientStatus === 'BOUNCED' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRecipientStatus('BOUNCED')}
                  >
                    Bounced
                  </Button>
                  <Button
                    variant={recipientStatus === 'FAILED' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setRecipientStatus('FAILED')}
                  >
                    Failed
                  </Button>

                  <div className="flex-1" />

                  {/* Search */}
                  <input
                    type="text"
                    placeholder="Search by email or name..."
                    className="px-3 py-1.5 rounded-md border border-input bg-background text-sm"
                    value={recipientSearch}
                    onChange={(e) => setRecipientSearch(e.target.value)}
                  />
                </div>

                {/* Table */}
                <div className="rounded-md border overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-3 font-medium text-sm">Contact</th>
                        <th className="text-left p-3 font-medium text-sm">Email</th>
                        <th className="text-left p-3 font-medium text-sm">Status</th>
                        <th className="text-left p-3 font-medium text-sm">Sent</th>
                        <th className="text-left p-3 font-medium text-sm">Delivered</th>
                        <th className="text-left p-3 font-medium text-sm">Opened</th>
                        <th className="text-left p-3 font-medium text-sm">Clicked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {isLoadingRecipients ? (
                        <tr>
                          <td colSpan={7} className="text-center p-8">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                          </td>
                        </tr>
                      ) : recipients.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center p-8 text-muted-foreground">
                            No recipients found
                          </td>
                        </tr>
                      ) : (
                        recipients.map((recipient: any) => (
                          <tr key={recipient.id} className="border-t hover:bg-muted/50">
                            <td className="p-3">{recipient.contact.name}</td>
                            <td className="p-3 text-sm text-muted-foreground">{recipient.contact.email}</td>
                            <td className="p-3">
                              <Badge className={statusBadgeColors[recipient.status as keyof typeof statusBadgeColors]}>
                                {recipient.status}
                              </Badge>
                            </td>
                            <td className="p-3 text-sm">
                              {recipient.sentAt ? (
                                <span className="text-emerald-500">✓</span>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                            <td className="p-3 text-sm">
                              {recipient.deliveredAt ? (
                                <span className="text-emerald-500">✓</span>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                            <td className="p-3 text-sm">
                              {recipient.openedAt ? (
                                <span className="text-blue-500">✓</span>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                            <td className="p-3 text-sm">
                              {recipient.clickedAt ? (
                                <span className="text-purple-500">✓</span>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {recipientsPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-sm text-muted-foreground">
                      Showing {((recipientsPagination.page - 1) * recipientsPagination.limit) + 1} to{' '}
                      {Math.min(recipientsPagination.page * recipientsPagination.limit, recipientsPagination.total)} of{' '}
                      {recipientsPagination.total} recipients
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRecipientPage(recipientPage - 1)}
                        disabled={recipientPage === 1}
                      >
                        Previous
                      </Button>
                      <span className="text-sm">
                        Page {recipientsPagination.page} of {recipientsPagination.totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRecipientPage(recipientPage + 1)}
                        disabled={recipientPage === recipientsPagination.totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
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
                  <BarChart data={!Array.isArray(messageStatus) ? [
                    { name: 'Queued', value: (messageStatus as any).queued ?? 0 },
                    { name: 'Sending', value: (messageStatus as any).sending ?? 0 },
                    { name: 'Sent', value: (messageStatus as any).sent ?? 0 },
                    { name: 'Delivered', value: (messageStatus as any).delivered ?? 0 },
                    { name: 'Opened', value: (messageStatus as any).opened ?? 0 },
                    { name: 'Clicked', value: (messageStatus as any).clicked ?? 0 },
                    { name: 'Bounced', value: (messageStatus as any).bounced ?? 0 },
                    { name: 'Failed', value: (messageStatus as any).failed ?? 0 },
                  ] : []}>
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

      {/* Preview Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-background border rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
          >
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">Email Preview</h3>
              <Button variant="ghost" size="icon" onClick={() => setShowPreviewModal(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {preview ? (
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-muted p-3 border-b">
                    <p className="text-sm font-medium">Subject: {preview.subject}</p>
                  </div>
                  <iframe
                    srcDoc={typeof preview.content === 'string' ? preview.content : preview.content?.html || ''}
                    className="w-full h-[600px] bg-white"
                    title="Email Preview"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-center h-[600px]">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
