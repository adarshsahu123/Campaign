'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Plus,
  Mail,
  MessageSquare,
  MessageCircle,
  Filter,
  MoreVertical,
  Play,
  Pause,
  Trash2,
  Copy,
  Eye,
  Calendar,
  Users,
  TrendingUp,
  Send,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { formatNumber, formatDate, formatPercentage } from '@/lib/utils';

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

interface CampaignsPageProps {
  defaultChannel?: string;
}

export default function CampaignsPage({ defaultChannel }: CampaignsPageProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Determine channel from URL path
  const getChannelFromPath = (path: string) => {
    if (path.includes('/campaigns/email')) return 'EMAIL';
    if (path.includes('/campaigns/sms')) return 'SMS';
    if (path.includes('/campaigns/whatsapp')) return 'WHATSAPP';
    return defaultChannel || '';
  };

  const [selectedChannel, setSelectedChannel] = useState<string>(getChannelFromPath(pathname));
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [page, setPage] = useState(1);

  // Update channel when pathname changes
  useEffect(() => {
    const channel = getChannelFromPath(pathname);
    setSelectedChannel(channel);
  }, [pathname, defaultChannel]);

  // Fetch campaigns
  const { data, isLoading } = useQuery({
    queryKey: ['campaigns', workspace?.id, page, selectedChannel, selectedStatus],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        page: page.toString(),
        limit: '25',
        ...(selectedChannel && { channel: selectedChannel }),
        ...(selectedStatus && { status: selectedStatus }),
      });
      return api.get(`/campaigns?${params}`);
    },
    enabled: !!workspace?.id,
  });

  // Fetch stats
  const { data: stats } = useQuery({
    queryKey: ['campaigns-stats', workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/stats?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete(`/campaigns/${id}?workspaceId=${workspace?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      toast({
        title: 'Campaign deleted',
        description: 'Campaign has been removed successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to delete',
        description: error.message || 'Could not delete campaign',
        variant: 'destructive',
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete "${name}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const campaigns = data?.data || [];
  const pagination = data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  return (
    <>
      <Header
        title="Campaigns"
        description="Create and manage your marketing campaigns"
      />

      <div className="p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Total Campaigns</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.totalCampaigns || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Total Sent</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.totalSent || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Delivered</div>
              <div className="text-2xl font-bold text-emerald-500">
                {formatNumber(stats?.totalDelivered || 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Opened</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.totalOpened || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Clicked</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.totalClicked || 0)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Actions Bar */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/campaigns')}
                  className={!selectedChannel ? 'bg-primary/10' : ''}
                >
                  All Channels
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/campaigns/email')}
                  className={selectedChannel === 'EMAIL' ? 'bg-primary/10' : ''}
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Email
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/campaigns/sms')}
                  className={selectedChannel === 'SMS' ? 'bg-primary/10' : ''}
                >
                  <MessageSquare className="w-4 h-4 mr-2" />
                  SMS
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/campaigns/whatsapp')}
                  className={selectedChannel === 'WHATSAPP' ? 'bg-primary/10' : ''}
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  WhatsApp
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedStatus}
                  onChange={(e) => {
                    setSelectedStatus(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 rounded-xl border border-input bg-background px-4 text-sm"
                >
                  <option value="">All Status</option>
                  <option value="DRAFT">Draft</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="SENDING">Sending</option>
                  <option value="SENT">Sent</option>
                  <option value="PAUSED">Paused</option>
                </select>
                <Button
                  variant="gradient"
                  size="sm"
                  onClick={() => router.push('/campaigns/new')}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Campaign
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Campaigns Table */}
        <Card>
          <CardHeader>
            <CardTitle>
              Campaigns ({formatNumber(pagination.total)})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
                <p className="text-muted-foreground">Loading campaigns...</p>
              </div>
            ) : campaigns.length === 0 ? (
              <div className="text-center py-12">
                <Send className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No campaigns yet</h3>
                <p className="text-muted-foreground mb-4">
                  Create your first campaign to start reaching your audience
                </p>
                <Button variant="gradient" onClick={() => router.push('/campaigns/new')}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Campaign
                </Button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-sm text-muted-foreground border-b">
                        <th className="pb-3 px-4 font-medium">Campaign</th>
                        <th className="pb-3 px-4 font-medium">Channel</th>
                        <th className="pb-3 px-4 font-medium">Status</th>
                        <th className="pb-3 px-4 font-medium">Recipients</th>
                        <th className="pb-3 px-4 font-medium">Performance</th>
                        <th className="pb-3 px-4 font-medium">Created</th>
                        <th className="pb-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {campaigns.map((campaign: any) => {
                        const ChannelIcon = channelIcons[campaign.channel as keyof typeof channelIcons] || Mail;
                        const openRate = campaign.totalRecipients > 0
                          ? (campaign.opened / campaign.totalRecipients) * 100
                          : 0;
                        const clickRate = campaign.totalRecipients > 0
                          ? (campaign.clicked / campaign.totalRecipients) * 100
                          : 0;

                        return (
                          <motion.tr
                            key={campaign.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="table-row-hover cursor-pointer"
                            onClick={() => router.push(`/campaigns/${campaign.id}`)}
                          >
                            <td className="py-3 px-4">
                              <div className="font-medium">{campaign.name}</div>
                              {campaign.subject && (
                                <div className="text-xs text-muted-foreground mt-1">
                                  {campaign.subject}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <Badge
                                variant="outline"
                                className={channelColors[campaign.channel as keyof typeof channelColors]}
                              >
                                <ChannelIcon className="w-3 h-3 mr-1" />
                                {campaign.channel}
                              </Badge>
                            </td>
                            <td className="py-3 px-4">
                              <Badge
                                variant="outline"
                                className={statusColors[campaign.status as keyof typeof statusColors]}
                              >
                                {campaign.status}
                              </Badge>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1 text-sm">
                                <Users className="w-4 h-4 text-muted-foreground" />
                                {formatNumber(campaign.totalRecipients || 0)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              {campaign.status === 'SENT' ? (
                                <div className="text-sm space-y-1">
                                  <div className="flex items-center gap-2">
                                    <TrendingUp className="w-3 h-3 text-muted-foreground" />
                                    <span>Open: {formatPercentage(openRate)}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <TrendingUp className="w-3 h-3 text-muted-foreground" />
                                    <span>Click: {formatPercentage(clickRate)}</span>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-sm">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-sm text-muted-foreground">
                                {formatDate(campaign.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div
                                className="flex items-center justify-end gap-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => router.push(`/campaigns/${campaign.id}`)}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                {campaign.status !== 'SENT' && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:text-destructive"
                                    onClick={() => handleDelete(campaign.id, campaign.name)}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Showing {((page - 1) * pagination.limit) + 1} to{' '}
                      {Math.min(page * pagination.limit, pagination.total)} of{' '}
                      {formatNumber(pagination.total)} campaigns
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        Previous
                      </Button>
                      <div className="text-sm">
                        Page {page} of {pagination.totalPages}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                        disabled={page === pagination.totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

