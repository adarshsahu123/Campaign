'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useWebSocket } from '@/hooks/use-websocket';
import { useToast } from '@/hooks/use-toast';
import {
  BarChart3,
  TrendingUp,
  Users,
  Mail,
  Zap,
  Download,
  FileText,
  Calendar as CalendarIcon,
  RefreshCw,
  Clock,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { DateRangePicker, type DateRange } from '@/components/ui/date-range-picker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScheduledReportsDialog } from '@/components/analytics/scheduled-reports-dialog';
import { Skeleton } from '@/components/ui/skeleton';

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

export default function AnalyticsPage() {
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket();
  const [showScheduledReports, setShowScheduledReports] = useState(false);

  // Date range state
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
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
    refetchInterval: isConnected ? false : 60000, // Poll every minute if WebSocket disconnected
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

    // Listen for analytics updates
    const socket = (window as any).socket;
    if (socket) {
      const handleMessageUpdate = () => {
        // Invalidate analytics queries when messages are updated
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
      const token = typeof window !== 'undefined' 
        ? localStorage.getItem('accessToken') 
        : null;

      const response = await fetch(`${API_URL}/api/v1/analytics/export?${params}`, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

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
      } else if (format === 'pdf') {
        // PDF export returns HTML - open in new window for printing/saving as PDF
        const html = await response.text();
        const blob = new Blob([html], { type: 'text/html' });
        const url = window.URL.createObjectURL(blob);
        const newWindow = window.open(url, '_blank');
        if (newWindow) {
          newWindow.onload = () => {
            // User can print to PDF from browser
            setTimeout(() => {
              newWindow.print();
            }, 500);
          };
        }
        toast({
          title: 'PDF opened',
          description: 'Use your browser\'s print dialog to save as PDF',
        });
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

  // Chart colors
  const CHART_COLORS = {
    sent: '#8884d8',
    delivered: '#82ca9d',
    opened: '#ffc658',
    clicked: '#ff7300',
    bounced: '#ff0000',
  };

  const PIE_COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7300'];

  // Loading skeleton
  if (isLoading) {
    return (
      <>
        <Header title="Analytics" description="Track your marketing performance and insights" />
        <div className="container mx-auto px-4 py-8 max-w-7xl space-y-6">
          {/* Controls Skeleton */}
          <div className="flex items-center justify-between">
            <Skeleton className="h-10 w-64" />
            <div className="flex gap-2">
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-10 w-32" />
              <Skeleton className="h-10 w-24" />
            </div>
          </div>

          {/* Overview Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-16 mb-2" />
                  <Skeleton className="h-3 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Charts Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-32 mb-2" />
                <Skeleton className="h-4 w-48" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-[300px] w-full" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-32 mb-2" />
                <Skeleton className="h-4 w-48" />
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
  const timeSeriesData = timeSeries || [];

  // Channel breakdown data for pie chart
  const channelData = [
    { name: 'Email', value: analytics?.byChannel.email?.sent || 0 },
    { name: 'SMS', value: analytics?.byChannel.sms?.sent || 0 },
    { name: 'WhatsApp', value: analytics?.byChannel.whatsapp?.sent || 0 },
  ].filter((item) => item.value > 0);

  // Empty state
  if (!analytics || overview.totalCampaigns === 0) {
    return (
      <>
        <Header title="Analytics" description="Track your marketing performance and insights" />
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <BarChart3 className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Analytics Data Yet</h3>
              <p className="text-muted-foreground text-center mb-6 max-w-md">
                Start sending campaigns to see your performance metrics, engagement rates, and insights here.
              </p>
              <Button onClick={() => window.location.href = '/campaigns/new'}>
                Create Your First Campaign
              </Button>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title="Analytics" description="Track your marketing performance and insights" />
      <div className="container mx-auto px-4 py-8 max-w-7xl space-y-6">
        {/* Controls */}
        <div className="flex items-center justify-between">
          <DateRangePicker
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
          />
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowScheduledReports(true)}
            >
              <Clock className="h-4 w-4 mr-2" />
              Schedule Report
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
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

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
              <Mail className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.totalCampaigns}</div>
              <p className="text-xs text-muted-foreground">In selected period</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sent</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.totalSent.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {overview.averageDeliveryRate.toFixed(1)}% delivery rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Open Rate</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.averageOpenRate.toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">
                {overview.totalOpened.toLocaleString()} of {overview.totalDelivered.toLocaleString()} opened
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Click Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.averageClickRate.toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">
                {overview.totalClicked.toLocaleString()} of {overview.totalDelivered.toLocaleString()} clicked
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Additional Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Delivered</CardTitle>
              <Mail className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.totalDelivered.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {overview.totalSent > 0 
                  ? ((overview.totalDelivered / overview.totalSent) * 100).toFixed(1) 
                  : 0}% of sent
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Bounced</CardTitle>
              <Mail className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.totalBounced.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {overview.totalSent > 0 
                  ? ((overview.totalBounced / overview.totalSent) * 100).toFixed(1) 
                  : 0}% bounce rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Complaints</CardTitle>
              <Mail className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview.totalComplained.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {overview.totalSent > 0 
                  ? ((overview.totalComplained / overview.totalSent) * 100).toFixed(2) 
                  : 0}% complaint rate
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Trends Line Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Engagement Trends</CardTitle>
              <CardDescription>Daily engagement metrics over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(value) => new Date(value).toLocaleDateString()}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="sent"
                    stroke={CHART_COLORS.sent}
                    name="Sent"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="delivered"
                    stroke={CHART_COLORS.delivered}
                    name="Delivered"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="opened"
                    stroke={CHART_COLORS.opened}
                    name="Opened"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="clicked"
                    stroke={CHART_COLORS.clicked}
                    name="Clicked"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Channel Breakdown Pie Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Channel Distribution</CardTitle>
              <CardDescription>Messages sent by channel</CardDescription>
            </CardHeader>
            <CardContent>
              {channelData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={channelData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${percent ? (percent * 100).toFixed(0) : 0}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {channelData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => value.toLocaleString()} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                  <Mail className="h-12 w-12 mb-4 opacity-50" />
                  <p>No channel data available</p>
                  <p className="text-xs mt-2">Send campaigns to see channel distribution</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Performance Metrics Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Performance Metrics</CardTitle>
            <CardDescription>Delivery, open, and click rates</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={[
                {
                  name: 'Email',
                  deliveryRate: analytics?.byChannel.email?.deliveryRate || 0,
                  openRate: analytics?.byChannel.email?.openRate || 0,
                  clickRate: analytics?.byChannel.email?.clickRate || 0,
                },
                ...(analytics?.byChannel.sms ? [{
                  name: 'SMS',
                  deliveryRate: analytics.byChannel.sms.deliveryRate,
                  openRate: 0,
                  clickRate: 0,
                }] : []),
                ...(analytics?.byChannel.whatsapp ? [{
                  name: 'WhatsApp',
                  deliveryRate: analytics.byChannel.whatsapp.deliveryRate,
                  openRate: 0,
                  clickRate: 0,
                }] : []),
              ]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="deliveryRate" fill={CHART_COLORS.delivered} name="Delivery Rate %" />
                <Bar dataKey="openRate" fill={CHART_COLORS.opened} name="Open Rate %" />
                <Bar dataKey="clickRate" fill={CHART_COLORS.clicked} name="Click Rate %" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top Campaigns */}
        <Card>
          <CardHeader>
            <CardTitle>Top Performing Campaigns</CardTitle>
            <CardDescription>Campaigns sorted by open rate</CardDescription>
          </CardHeader>
          <CardContent>
            {topCampaigns.length > 0 ? (
              <div className="space-y-4">
                {topCampaigns.map((campaign) => (
                  <div
                    key={campaign.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                    onClick={() => window.location.href = `/campaigns/${campaign.id}`}
                  >
                    <div className="flex-1">
                      <h4 className="font-medium">{campaign.name}</h4>
                      <p className="text-sm text-muted-foreground">
                        {campaign.channel} • {campaign.sent.toLocaleString()} sent
                      </p>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Open Rate</p>
                        <p className="text-lg font-bold">{campaign.openRate.toFixed(1)}%</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Click Rate</p>
                        <p className="text-lg font-bold">{campaign.clickRate.toFixed(1)}%</p>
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
        <ScheduledReportsDialog
          open={showScheduledReports}
          onOpenChange={setShowScheduledReports}
          workspaceId={workspaceId || ''}
        />
      </div>
    </>
  );
}
