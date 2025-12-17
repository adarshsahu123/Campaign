'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useWebSocket } from '@/hooks/use-websocket';
import { useToast } from '@/hooks/use-toast';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Users,
  Mail,
  Zap,
  Download,
  FileText,
  RefreshCw,
  Clock,
  MousePointerClick,
  Eye,
  Send,
  AlertTriangle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  DonutChart,
  LineChart,
  Line,
  Legend,
} from '@tremor/react';
import { DateRangePicker, type DateRange } from '@/components/ui/date-range-picker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScheduledReportsDialog } from '@/components/analytics/scheduled-reports-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface WorkspaceAnalytics {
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
    email: {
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
      complaintRate: number;
    };
    sms?: {
      sent: number;
      delivered: number;
      deliveryRate: number;
    };
    whatsapp?: {
      sent: number;
      delivered: number;
      deliveryRate: number;
    };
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
    channel: 'EMAIL' | 'SMS' | 'WHATSAPP';
    sent: number;
    openRate: number;
    clickRate: number;
  }>;
}

interface TimeSeriesData {
  period: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
}

// Metric card component
function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendValue,
  color = 'blue',
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  color?: 'blue' | 'green' | 'amber' | 'red' | 'purple';
}) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400',
    green: 'bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    red: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400',
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold tracking-tight">{value}</p>
              {trend && trendValue && (
                <span
                  className={`flex items-center text-xs font-medium ${
                    trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-muted-foreground'
                  }`}
                >
                  {trend === 'up' ? <TrendingUp className="h-3 w-3 mr-0.5" /> : trend === 'down' ? <TrendingDown className="h-3 w-3 mr-0.5" /> : null}
                  {trendValue}
                </span>
              )}
            </div>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket();
  const [showScheduledReports, setShowScheduledReports] = useState(false);

  // Date range state
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    to: new Date(),
  });

  // Fetch workspace analytics
  const { data: analytics, isLoading, refetch } = useQuery<WorkspaceAnalytics>({
    queryKey: ['workspace-analytics', workspaceId, dateRange.from, dateRange.to],
    queryFn: async () => {
      if (!workspaceId) throw new Error('Workspace ID required');
      const params = new URLSearchParams({
        workspaceId,
        ...(dateRange.from && { startDate: dateRange.from.toISOString() }),
        ...(dateRange.to && { endDate: dateRange.to.toISOString() }),
      });
      return api.get(`/analytics/workspace?${params}`);
    },
    enabled: !!workspaceId && !!dateRange.from && !!dateRange.to,
    refetchInterval: isConnected ? false : 60000,
  });

  // Fetch time-series data
  const { data: timeSeries, isLoading: isLoadingTimeSeries } = useQuery<TimeSeriesData[]>({
    queryKey: ['time-series-analytics', workspaceId, dateRange.from, dateRange.to],
    queryFn: async () => {
      if (!workspaceId) throw new Error('Workspace ID required');
      const params = new URLSearchParams({
        workspaceId,
        granularity: 'daily',
        days: Math.ceil((dateRange.to!.getTime() - dateRange.from!.getTime()) / (1000 * 60 * 60 * 24)).toString(),
      });
      return api.get(`/analytics/time-series?${params}`);
    },
    enabled: !!workspaceId && !!dateRange.from && !!dateRange.to,
  });

  // Real-time updates via WebSocket
  useEffect(() => {
    if (!isConnected || !workspaceId) return;

    const socket = (window as any).socket;
    if (socket) {
      const handleMessageUpdate = () => {
        queryClient.invalidateQueries({ queryKey: ['workspace-analytics'] });
        queryClient.invalidateQueries({ queryKey: ['time-series-analytics'] });
      };

      socket.on('message:status_updated', handleMessageUpdate);
      socket.on('campaign:status_updated', handleMessageUpdate);

      return () => {
        socket.off('message:status_updated', handleMessageUpdate);
        socket.off('campaign:status_updated', handleMessageUpdate);
      };
    }
  }, [isConnected, workspaceId, queryClient]);

  // Export handlers
  const handleExport = async (format: 'csv' | 'json' | 'pdf') => {
    try {
      if (!workspaceId) return;

      const params = new URLSearchParams({
        workspaceId,
        format,
        ...(dateRange.from && { startDate: dateRange.from.toISOString() }),
        ...(dateRange.to && { endDate: dateRange.to.toISOString() }),
      });

      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

      const response = await fetch(`${API_URL}/api/v1/analytics/export?${params}`, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });

      if (!response.ok) throw new Error('Export failed');

      if (format === 'json') {
        const data = await response.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analytics-report-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analytics-report-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }

      toast({
        title: 'Export started',
        description: `Your analytics report is being downloaded as ${format.toUpperCase()}`,
      });
    } catch (error: any) {
      toast({
        title: 'Export failed',
        description: error.message || 'Could not export analytics',
        variant: 'destructive',
      });
    }
  };

  // Loading skeleton
  if (isLoading) {
    return (
      <>
        <Header title="Analytics" description="Track your marketing performance and insights" />
        <div className="container mx-auto px-4 py-8 max-w-7xl space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-10 w-64" />
            <div className="flex gap-2">
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-10 w-32" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="pt-6">
                  <Skeleton className="h-4 w-24 mb-2" />
                  <Skeleton className="h-8 w-16 mb-2" />
                  <Skeleton className="h-3 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[300px] w-full" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[300px] w-full" />
              </CardContent>
            </Card>
          </div>
        </div>
      </>
    );
  }

  const overview = analytics?.overview || {
    totalCampaigns: 0,
    totalSent: 0,
    totalDelivered: 0,
    totalOpened: 0,
    totalClicked: 0,
    totalBounced: 0,
    totalComplained: 0,
    averageOpenRate: 0,
    averageClickRate: 0,
    averageDeliveryRate: 0,
  };

  const trends = analytics?.trends || [];
  const topCampaigns = analytics?.topCampaigns || [];

  // Transform trends data for Tremor
  const chartData = trends.map((t) => ({
    date: new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    Sent: t.sent,
    Delivered: t.delivered,
    Opened: t.opened,
    Clicked: t.clicked,
  }));

  // Channel breakdown data for donut chart
  const channelData = [
    { name: 'Email', value: analytics?.byChannel.email?.sent || 0 },
    { name: 'SMS', value: analytics?.byChannel.sms?.sent || 0 },
    { name: 'WhatsApp', value: analytics?.byChannel.whatsapp?.sent || 0 },
  ].filter((item) => item.value > 0);

  // Funnel data
  const funnelData = [
    { stage: 'Sent', value: overview.totalSent, color: 'blue' },
    { stage: 'Delivered', value: overview.totalDelivered, color: 'green' },
    { stage: 'Opened', value: overview.totalOpened, color: 'amber' },
    { stage: 'Clicked', value: overview.totalClicked, color: 'purple' },
  ];

  // Performance by channel
  const performanceData = [
    {
      channel: 'Email',
      'Delivery Rate': analytics?.byChannel.email?.deliveryRate || 0,
      'Open Rate': analytics?.byChannel.email?.openRate || 0,
      'Click Rate': analytics?.byChannel.email?.clickRate || 0,
    },
    ...(analytics?.byChannel.sms
      ? [{ channel: 'SMS', 'Delivery Rate': analytics.byChannel.sms.deliveryRate, 'Open Rate': 0, 'Click Rate': 0 }]
      : []),
    ...(analytics?.byChannel.whatsapp
      ? [{ channel: 'WhatsApp', 'Delivery Rate': analytics.byChannel.whatsapp.deliveryRate, 'Open Rate': 0, 'Click Rate': 0 }]
      : []),
  ];

  // Empty state
  if (!analytics || overview.totalCampaigns === 0) {
    return (
      <>
        <Header title="Analytics" description="Track your marketing performance and insights" />
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="p-4 rounded-full bg-muted mb-4">
                <BarChart3 className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2">No Analytics Data Yet</h3>
              <p className="text-muted-foreground text-center mb-6 max-w-md">
                Start sending campaigns to see your performance metrics, engagement rates, and insights here.
              </p>
              <Button onClick={() => (window.location.href = '/campaigns/new')}>Create Your First Campaign</Button>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title="Analytics" description="Track your marketing performance and insights" />
      <div className="container mx-auto px-4 py-8 max-w-7xl space-y-8">
        {/* Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <DateRangePicker dateRange={dateRange} onDateRangeChange={setDateRange} />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowScheduledReports(true)}>
              <Clock className="h-4 w-4 mr-2" />
              Schedule
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport('csv')}>
                  <FileText className="h-4 w-4 mr-2" />
                  Export as CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('json')}>
                  <FileText className="h-4 w-4 mr-2" />
                  Export as JSON
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Sent"
            value={overview.totalSent.toLocaleString()}
            subtitle={`${overview.totalCampaigns} campaigns`}
            icon={Send}
            color="blue"
          />
          <MetricCard
            title="Delivery Rate"
            value={`${overview.averageDeliveryRate.toFixed(1)}%`}
            subtitle={`${overview.totalDelivered.toLocaleString()} delivered`}
            icon={Mail}
            color="green"
          />
          <MetricCard
            title="Open Rate"
            value={`${overview.averageOpenRate.toFixed(1)}%`}
            subtitle={`${overview.totalOpened.toLocaleString()} opened`}
            icon={Eye}
            color="amber"
          />
          <MetricCard
            title="Click Rate"
            value={`${overview.averageClickRate.toFixed(1)}%`}
            subtitle={`${overview.totalClicked.toLocaleString()} clicked`}
            icon={MousePointerClick}
            color="purple"
          />
        </div>

        {/* Secondary Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricCard
            title="Bounced"
            value={overview.totalBounced.toLocaleString()}
            subtitle={`${overview.totalSent > 0 ? ((overview.totalBounced / overview.totalSent) * 100).toFixed(2) : 0}% bounce rate`}
            icon={AlertTriangle}
            color="red"
          />
          <MetricCard
            title="Complaints"
            value={overview.totalComplained.toLocaleString()}
            subtitle={`${overview.totalSent > 0 ? ((overview.totalComplained / overview.totalSent) * 100).toFixed(3) : 0}% complaint rate`}
            icon={AlertTriangle}
            color="red"
          />
          <MetricCard
            title="Engaged Contacts"
            value={overview.totalClicked.toLocaleString()}
            subtitle="Contacts who clicked"
            icon={Users}
            color="purple"
          />
        </div>

        {/* Charts Section */}
        <Tabs defaultValue="trends" className="space-y-6">
          <TabsList>
            <TabsTrigger value="trends">Engagement Trends</TabsTrigger>
            <TabsTrigger value="funnel">Conversion Funnel</TabsTrigger>
            <TabsTrigger value="channels">Channel Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="trends" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Main Trend Chart */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Engagement Over Time</CardTitle>
                  <CardDescription>Daily engagement metrics for the selected period</CardDescription>
                </CardHeader>
                <CardContent>
                  {chartData.length > 0 ? (
                    <AreaChart
                      className="h-80"
                      data={chartData}
                      index="date"
                      categories={['Sent', 'Delivered', 'Opened', 'Clicked']}
                      colors={['blue', 'green', 'amber', 'purple']}
                      valueFormatter={(value) => value.toLocaleString()}
                      showLegend={true}
                      showGridLines={true}
                      showAnimation={true}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-80 text-muted-foreground">
                      No trend data available
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Channel Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle>Channel Distribution</CardTitle>
                  <CardDescription>Messages by channel</CardDescription>
                </CardHeader>
                <CardContent>
                  {channelData.length > 0 ? (
                    <DonutChart
                      className="h-60"
                      data={channelData}
                      category="value"
                      index="name"
                      colors={['blue', 'cyan', 'green']}
                      valueFormatter={(value) => value.toLocaleString()}
                      showAnimation={true}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-60 text-muted-foreground">
                      No channel data
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="funnel" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Conversion Funnel</CardTitle>
                <CardDescription>Message journey from sent to clicked</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {funnelData.map((stage, index) => {
                    const percentage = overview.totalSent > 0 ? (stage.value / overview.totalSent) * 100 : 0;
                    const prevValue = index > 0 ? funnelData[index - 1].value : stage.value;
                    const dropoff = prevValue > 0 ? ((prevValue - stage.value) / prevValue) * 100 : 0;

                    return (
                      <div key={stage.stage} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="font-medium">{stage.stage}</span>
                            <span className="text-2xl font-bold">{stage.value.toLocaleString()}</span>
                          </div>
                          <div className="flex items-center gap-4 text-sm">
                            <span className="text-muted-foreground">{percentage.toFixed(1)}% of sent</span>
                            {index > 0 && dropoff > 0 && (
                              <Badge variant="secondary" className="text-red-600">
                                -{dropoff.toFixed(1)}% dropoff
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="h-8 bg-muted rounded-lg overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${
                              stage.color === 'blue'
                                ? 'bg-blue-500'
                                : stage.color === 'green'
                                ? 'bg-green-500'
                                : stage.color === 'amber'
                                ? 'bg-amber-500'
                                : 'bg-purple-500'
                            }`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="channels" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Channel Performance</CardTitle>
                <CardDescription>Delivery, open, and click rates by channel</CardDescription>
              </CardHeader>
              <CardContent>
                {performanceData.length > 0 ? (
                  <BarChart
                    className="h-80"
                    data={performanceData}
                    index="channel"
                    categories={['Delivery Rate', 'Open Rate', 'Click Rate']}
                    colors={['green', 'amber', 'purple']}
                    valueFormatter={(value) => `${value.toFixed(1)}%`}
                    showLegend={true}
                    showAnimation={true}
                  />
                ) : (
                  <div className="flex items-center justify-center h-80 text-muted-foreground">
                    No performance data available
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Top Campaigns */}
        <Card>
          <CardHeader>
            <CardTitle>Top Performing Campaigns</CardTitle>
            <CardDescription>Campaigns ranked by engagement</CardDescription>
          </CardHeader>
          <CardContent>
            {topCampaigns.length > 0 ? (
              <div className="space-y-3">
                {topCampaigns.map((campaign, index) => (
                  <div
                    key={campaign.id}
                    className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                    onClick={() => (window.location.href = `/campaigns/${campaign.id}`)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted font-bold text-sm">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="font-medium">{campaign.name}</h4>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Badge variant="outline" className="text-xs">
                            {campaign.channel}
                          </Badge>
                          <span>{campaign.sent.toLocaleString()} sent</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-8">
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Open Rate</p>
                        <p className="text-xl font-bold text-amber-600">{campaign.openRate.toFixed(1)}%</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Click Rate</p>
                        <p className="text-xl font-bold text-purple-600">{campaign.clickRate.toFixed(1)}%</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <BarChart3 className="h-12 w-12 mb-4 opacity-50" />
                <p>No campaign data available</p>
                <p className="text-xs mt-2">Send campaigns to see performance metrics</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Scheduled Reports Dialog */}
        <ScheduledReportsDialog open={showScheduledReports} onOpenChange={setShowScheduledReports} workspaceId={workspaceId || ''} />
      </div>
    </>
  );
}
