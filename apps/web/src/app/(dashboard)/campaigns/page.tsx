'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

// Mark page as dynamic to prevent static generation
export const dynamic = 'force-dynamic';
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
  RefreshCw,
  MousePointerClick,
  MailOpen,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { useWebSocket } from '@/hooks/use-websocket';
import { formatNumber, formatDate, formatPercentage } from '@/lib/utils';
import type { CampaignsResponse, CampaignStats } from '@/types/api';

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

function CampaignsPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket();

  // Determine channel from URL path or search params
  const getChannelFromPath = (path: string) => {
    if (path.includes('/campaigns/email')) return 'EMAIL';
    if (path.includes('/campaigns/sms')) return 'SMS';
    if (path.includes('/campaigns/whatsapp')) return 'WHATSAPP';
    const channelParam = searchParams.get('channel');
    return channelParam?.toUpperCase() || '';
  };

  const [selectedChannel, setSelectedChannel] = useState<string>(getChannelFromPath(pathname));
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [page, setPage] = useState(1);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Update channel when pathname changes
  useEffect(() => {
    const channel = getChannelFromPath(pathname);
    setSelectedChannel(channel);
  }, [pathname, searchParams]);

  // Fetch campaigns
  // WebSocket will handle real-time updates, so we can reduce polling frequency
  const { data, isLoading } = useQuery<CampaignsResponse>({
    queryKey: ['campaigns', workspace?.id, page, selectedChannel, selectedStatus],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        page: page.toString(),
        limit: '25',
        ...(selectedChannel && { channel: selectedChannel }),
        ...(selectedStatus && { status: selectedStatus }),
      });
      return api.get<CampaignsResponse>(`/campaigns?${params}`);
    },
    enabled: !!workspace?.id,
    // Only poll if WebSocket is disconnected (fallback)
    refetchInterval: isConnected ? false : 30000,
    refetchIntervalInBackground: true,
  });

  // Fetch stats
  // WebSocket will handle real-time updates, so we can reduce polling frequency
  const { data: stats } = useQuery<CampaignStats>({
    queryKey: ['campaigns-stats', workspace?.id],
    queryFn: async () => {
      return api.get<CampaignStats>(`/campaigns/stats?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id,
    // Only poll if WebSocket is disconnected (fallback)
    refetchInterval: isConnected ? false : 30000,
    refetchIntervalInBackground: true,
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

  // Duplicate mutation
  const duplicateMutation = useMutation<{ id: string }, Error, string>({
    mutationFn: async (id: string) => {
      return api.post(`/campaigns/${id}/duplicate?workspaceId=${workspace?.id}`, {});
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast({
        title: 'Campaign duplicated',
        description: 'A copy has been created as a draft',
      });
      // Navigate to the new campaign
      router.push(`/campaigns/${data.id}`);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to duplicate',
        description: error.message || 'Could not duplicate campaign',
        variant: 'destructive',
      });
    },
  });

  // Resend mutation
  const resendMutation = useMutation<{ message: string }, Error, { id: string; filter: string }>({
    mutationFn: async ({ id, filter }: { id: string; filter: string }) => {
      return api.post(`/campaigns/${id}/resend?workspaceId=${workspace?.id}`, { filter });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast({
        title: 'Campaign resending',
        description: data.message || 'Campaign is being resent to filtered contacts',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to resend',
        description: error.message || 'Could not resend campaign',
        variant: 'destructive',
      });
    },
  });

  // Send mutation
  const sendMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.post(`/campaigns/${id}/send?workspaceId=${workspace?.id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      toast({
        title: 'Campaign sent',
        description: 'Campaign is being sent to recipients',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to send',
        description: error.message || 'Could not send campaign',
        variant: 'destructive',
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete "${name}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleDuplicate = (id: string) => {
    duplicateMutation.mutate(id);
  };

  const handleResend = (id: string, filter: string) => {
    setOpenDropdown(null); // Close dropdown after selection
    resendMutation.mutate({ id, filter });
  };

  const handleSend = (id: string, name: string) => {
    if (confirm(`Are you sure you want to send "${name}"?`)) {
      sendMutation.mutate(id);
    }
  };

  // Fix stuck campaigns mutation
  const fixStuckMutation = useMutation<{ fixed: number; campaigns: string[] }, Error, string | undefined>({
    mutationFn: async (workspaceId?: string) => {
      const params = workspaceId ? `?workspaceId=${workspaceId}` : '';
      return api.post(`/campaigns/fix-stuck${params}`, {});
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast({
        title: 'Stuck campaigns fixed',
        description: `Fixed ${data.fixed} campaign(s) that were stuck in SENDING status`,
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to fix stuck campaigns',
        description: error.message || 'Could not fix stuck campaigns',
        variant: 'destructive',
      });
    },
  });

  const handleFixStuck = () => {
    if (confirm('This will check and fix any campaigns stuck in SENDING status. Continue?')) {
      fixStuckMutation.mutate(workspace?.id);
    }
  };

  // Pause mutation
  const pauseMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.post(`/campaigns/${id}/pause?workspaceId=${workspace?.id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      toast({
        title: 'Campaign paused',
        description: 'Campaign has been paused successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to pause',
        description: error.message || 'Could not pause campaign',
        variant: 'destructive',
      });
    },
  });

  // Resume mutation
  const resumeMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.post(`/campaigns/${id}/resume?workspaceId=${workspace?.id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      toast({
        title: 'Campaign resumed',
        description: 'Campaign has been resumed successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to resume',
        description: error.message || 'Could not resume campaign',
        variant: 'destructive',
      });
    },
  });

  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.post(`/campaigns/${id}/cancel?workspaceId=${workspace?.id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      toast({
        title: 'Campaign cancelled',
        description: 'Campaign has been cancelled successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to cancel',
        description: error.message || 'Could not cancel campaign',
        variant: 'destructive',
      });
    },
  });

  const handlePause = (id: string, name: string) => {
    if (confirm(`Are you sure you want to pause "${name}"?`)) {
      pauseMutation.mutate(id);
    }
  };

  const handleResume = (id: string, name: string) => {
    if (confirm(`Are you sure you want to resume "${name}"?`)) {
      resumeMutation.mutate(id);
    }
  };

  const handleCancel = (id: string, name: string) => {
    if (confirm(`Are you sure you want to cancel "${name}"? This action cannot be undone.`)) {
      cancelMutation.mutate(id);
    }
  };

  const toggleDropdown = (campaignId: string) => {
    setOpenDropdown(openDropdown === campaignId ? null : campaignId);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenDropdown(null);
    if (openDropdown) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [openDropdown]);

  const campaigns = data?.data || [];
  const pagination = data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  return (
    <>
      <Header
        title="Campaigns"
        description="Create and manage your marketing campaigns"
      />

      <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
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
                  variant="outline"
                  size="sm"
                  onClick={handleFixStuck}
                  disabled={fixStuckMutation.isPending}
                  title="Fix campaigns stuck in SENDING status"
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${fixStuckMutation.isPending ? 'animate-spin' : ''}`} />
                  Fix Stuck
                </Button>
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
              <TooltipProvider>
                <div className="w-full overflow-x-auto -mx-4 sm:mx-0">
                  <div className="inline-block min-w-full align-middle px-4 sm:px-0">
                    <table className="w-full table-auto min-w-[900px] sm:min-w-0 table-fixed">
                      <thead>
                        <tr className="text-left text-xs sm:text-sm text-muted-foreground border-b">
                          <th className="pb-3 px-2 sm:px-3 font-medium w-[30%] max-w-[300px]">Campaign</th>
                          <th className="pb-3 px-2 sm:px-3 font-medium hidden sm:table-cell w-[10%]">Channel</th>
                          <th className="pb-3 px-2 sm:px-3 font-medium w-[12%]">Status</th>
                          <th className="pb-3 px-2 sm:px-3 font-medium hidden md:table-cell w-[12%]">Recipients</th>
                          <th className="pb-3 px-2 sm:px-3 font-medium hidden lg:table-cell w-[15%]">Performance</th>
                          <th className="pb-3 px-2 sm:px-3 font-medium hidden xl:table-cell w-[10%]">Created</th>
                          <th className="pb-3 px-2 sm:px-3 font-medium text-right w-[11%]">Actions</th>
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
                            <td className="py-3 px-2 sm:px-3 w-[30%] max-w-[300px]">
                              <div className="min-w-0">
                                <Tooltip delayDuration={200}>
                                  <TooltipTrigger asChild>
                                    <div 
                                      className="font-medium truncate text-sm cursor-pointer hover:text-primary transition-colors block"
                                    >
                                      {campaign.name}
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent side="right" className="max-w-sm">
                                    <p className="break-words font-medium">{campaign.name}</p>
                                  </TooltipContent>
                                </Tooltip>
                                {campaign.subject && (
                                  <Tooltip delayDuration={200}>
                                    <TooltipTrigger asChild>
                                      <div 
                                        className="text-xs text-muted-foreground mt-1 truncate cursor-pointer hover:text-foreground transition-colors block"
                                      >
                                        {campaign.subject}
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="right" className="max-w-sm">
                                      <p className="break-words text-xs">{campaign.subject}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-2 sm:px-3 hidden sm:table-cell">
                              <Badge
                                variant="outline"
                                className={channelColors[campaign.channel as keyof typeof channelColors]}
                              >
                                <ChannelIcon className="w-3 h-3 mr-1" />
                                <span className="hidden md:inline">{campaign.channel}</span>
                              </Badge>
                            </td>
                            <td className="py-3 px-2 sm:px-3">
                              <Badge
                                variant="outline"
                                className={statusColors[campaign.status as keyof typeof statusColors]}
                              >
                                <span className="text-xs">{campaign.status}</span>
                              </Badge>
                            </td>
                            <td className="py-3 px-2 sm:px-3 hidden md:table-cell">
                              <div className="flex items-center gap-1 text-xs sm:text-sm">
                                <Users className="w-3 h-3 sm:w-4 sm:h-4 text-muted-foreground" />
                                {formatNumber(campaign.totalRecipients || 0)}
                              </div>
                            </td>
                            <td className="py-3 px-2 sm:px-3 hidden lg:table-cell">
                              {campaign.status === 'SENT' ? (
                                <div className="flex flex-col gap-1.5">
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex items-center gap-1.5 text-xs">
                                        <MailOpen className="w-3.5 h-3.5 text-blue-500" />
                                        <span className="font-medium">{formatPercentage(openRate)}</span>
                                        <span className="text-muted-foreground">open</span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Open Rate: {formatPercentage(openRate)}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="flex items-center gap-1.5 text-xs">
                                        <MousePointerClick className="w-3.5 h-3.5 text-purple-500" />
                                        <span className="font-medium">{formatPercentage(clickRate)}</span>
                                        <span className="text-muted-foreground">click</span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Click Rate: {formatPercentage(clickRate)}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </div>
                              ) : (campaign.status === 'SENDING' || campaign.status === 'PAUSED') && (campaign.sentCount || 0) + (campaign.queuedCount || 0) > 0 ? (
                                <div className="flex flex-col gap-1.5">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="text-muted-foreground">
                                      {formatNumber(campaign.sentCount || 0)} / {formatNumber((campaign.sentCount || 0) + (campaign.queuedCount || 0))}
                                    </span>
                                    <span className="font-medium text-foreground">
                                      {Math.min(campaign.progressPercentage || 0, 100)}%
                                    </span>
                                  </div>
                                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className="bg-primary h-full rounded-full transition-all duration-300"
                                      style={{ width: `${Math.min(campaign.progressPercentage || 0, 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-sm">—</span>
                              )}
                            </td>
                            <td className="py-3 px-2 sm:px-3 hidden xl:table-cell">
                              <div className="text-xs sm:text-sm text-muted-foreground">
                                {formatDate(campaign.createdAt)}
                              </div>
                            </td>
                            <td className="py-3 px-2 sm:px-3">
                              <div
                                className="flex items-center justify-end gap-1 sm:gap-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 sm:h-8 sm:w-8"
                                  onClick={() => router.push(`/campaigns/${campaign.id}`)}
                                  title="View Details"
                                >
                                  <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </Button>
                                
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 sm:h-8 sm:w-8 hidden sm:flex"
                                  onClick={() => handleDuplicate(campaign.id)}
                                  disabled={duplicateMutation.isPending}
                                  title="Duplicate Campaign"
                                >
                                  <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                </Button>

                                {campaign.status === 'DRAFT' && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-emerald-500 hover:text-emerald-600"
                                    onClick={() => handleSend(campaign.id, campaign.name)}
                                    disabled={sendMutation.isPending}
                                    title="Send Campaign"
                                  >
                                    <Send className="w-4 h-4" />
                                  </Button>
                                )}

                                {(campaign.status === 'SENDING' || campaign.status === 'SCHEDULED') && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-orange-500 hover:text-orange-600"
                                      onClick={() => handlePause(campaign.id, campaign.name)}
                                      disabled={pauseMutation.isPending}
                                      title="Pause Campaign"
                                    >
                                      <Pause className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-destructive hover:text-destructive"
                                      onClick={() => handleCancel(campaign.id, campaign.name)}
                                      disabled={cancelMutation.isPending}
                                      title="Cancel Campaign"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </>
                                )}

                                {campaign.status === 'PAUSED' && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-emerald-500 hover:text-emerald-600"
                                      onClick={() => handleResume(campaign.id, campaign.name)}
                                      disabled={resumeMutation.isPending}
                                      title="Resume Campaign"
                                    >
                                      <Play className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-destructive hover:text-destructive"
                                      onClick={() => handleCancel(campaign.id, campaign.name)}
                                      disabled={cancelMutation.isPending}
                                      title="Cancel Campaign"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </>
                                )}

                                {campaign.status === 'SENT' && (
                                  <div className="relative">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      title="Resend Campaign"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleDropdown(campaign.id);
                                      }}
                                    >
                                      <RefreshCw className="w-4 h-4" />
                                    </Button>
                                    {openDropdown === campaign.id && (
                                      <div className="absolute right-0 top-10 w-48 bg-popover border rounded-lg shadow-lg z-50">
                                        <div className="p-2 space-y-1">
                                          <button
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-accent rounded-md transition-colors"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleResend(campaign.id, 'NON_OPENERS');
                                            }}
                                            disabled={resendMutation.isPending}
                                          >
                                            📧 Resend to Non-Openers
                                          </button>
                                          <button
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-accent rounded-md transition-colors"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleResend(campaign.id, 'NON_CLICKERS');
                                            }}
                                            disabled={resendMutation.isPending}
                                          >
                                            🖱️ Resend to Non-Clickers
                                          </button>
                                          <button
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-accent rounded-md transition-colors"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleResend(campaign.id, 'BOUNCED');
                                            }}
                                            disabled={resendMutation.isPending}
                                          >
                                            ⚠️ Resend to Bounced
                                          </button>
                                          <button
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-accent rounded-md transition-colors"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleResend(campaign.id, 'ALL');
                                            }}
                                            disabled={resendMutation.isPending}
                                          >
                                            🔄 Resend to All
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {(campaign.status === 'DRAFT' || campaign.status === 'SCHEDULED') && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:text-destructive"
                                    onClick={() => handleDelete(campaign.id, campaign.name)}
                                    disabled={deleteMutation.isPending}
                                    title="Delete Campaign"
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
              </TooltipProvider>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function CampaignsPage() {
  return (
    <Suspense fallback={
      <div className="p-6">
        <div className="text-center py-12">
          <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
          <p className="text-muted-foreground">Loading campaigns...</p>
        </div>
      </div>
    }>
      <CampaignsPageContent />
    </Suspense>
  );
}

