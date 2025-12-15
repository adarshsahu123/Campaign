'use client';

import React, { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, BarChart3, Play, Pause, Edit, Zap, CheckCircle2, XCircle, Clock, AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Automation } from '@/components/automation/types';

export default function AutomationDetailPage() {
  const router = useRouter();
  const params = useParams();
  const automationId = params.id as string;
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const workspaceId = workspace?.id;
  const [activeTab, setActiveTab] = useState('overview');

  // Fetch automation details
  const { data: automation, isLoading: isLoadingAutomation } = useQuery<Automation | null>({
    queryKey: ['automation', automationId, workspaceId],
    queryFn: async () => {
      if (!workspaceId || !automationId) return null;
      return api.get<Automation>(`/automations/${automationId}?workspaceId=${workspaceId}`);
    },
    enabled: !!workspaceId && !!automationId,
  });

  // Fetch automation analytics
  const { data: analytics, isLoading: isLoadingAnalytics } = useQuery<{
    automation: {
      id: string;
      name: string;
      status: string;
      totalRuns: number;
      activeRuns: number;
      completedRuns: number;
    };
    runs: {
      total: number;
      completed: number;
      failed: number;
      running: number;
      waiting: number;
      successRate: number;
      averageDurationMs: number;
    };
  } | null>({
    queryKey: ['automation-analytics', automationId, workspaceId],
    queryFn: async () => {
      if (!workspaceId || !automationId) return null;
      return api.get(`/automations/${automationId}/analytics?workspaceId=${workspaceId}`);
    },
    enabled: !!workspaceId && !!automationId,
  });

  // Fetch run history
  const { data: runsData, isLoading: isLoadingRuns } = useQuery<{
    runs: Array<{
      id: string;
      status: string;
      contactId: string;
      contact?: { email?: string; firstName?: string };
      startedAt?: string | null;
      completedAt?: string | null;
      errorMessage?: string | null;
    }>;
    pagination: {
      total: number;
      limit: number;
      offset: number;
      hasMore: boolean;
    };
  } | null>({
    queryKey: ['automation-runs', automationId, workspaceId],
    queryFn: async () => {
      if (!workspaceId || !automationId) return null;
      return api.get(`/automations/${automationId}/runs?workspaceId=${workspaceId}&limit=50`);
    },
    enabled: !!workspaceId && !!automationId,
  });

  const isLoading = isLoadingAutomation || isLoadingAnalytics || isLoadingRuns;

  if (isLoading) {
    return (
      <>
        <Header title="Automation Details" description="View automation performance and analytics" />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Loading automation...</div>
        </div>
      </>
    );
  }

  if (!automation) {
    return (
      <>
        <Header title="Automation Details" description="View automation performance and analytics" />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Automation not found</div>
        </div>
      </>
    );
  }

  // TypeScript now knows automation is not null after the check above

  const runStats = analytics?.runs || {
    total: 0,
    completed: 0,
    failed: 0,
    running: 0,
    waiting: 0,
    successRate: 0,
    averageDurationMs: 0,
  };
  const runs = runsData?.runs || [];
  const statusColors: Record<string, string> = {
    ACTIVE: 'bg-green-500',
    PAUSED: 'bg-yellow-500',
    DRAFT: 'bg-gray-500',
  };

  const runStatusColors: Record<string, { bg: string; text: string; icon: any }> = {
    COMPLETED: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle2 },
    FAILED: { bg: 'bg-red-100', text: 'text-red-800', icon: XCircle },
    RUNNING: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Play },
    WAITING: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock },
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  return (
    <>
      <Header
        title={automation.name || 'Automation Details'}
        description={automation.description || 'View automation performance and analytics'}
      >
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={() => router.push('/automation')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button variant="outline" onClick={() => router.push(`/automation/${automationId}/edit`)}>
            <Edit className="mr-2 h-4 w-4" />
            Edit
          </Button>
        </div>
      </Header>

      <div className="p-6 space-y-6">
        {/* Status and Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Status</CardTitle>
              <div className={`h-3 w-3 rounded-full ${statusColors[automation.status] || 'bg-gray-500'}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold capitalize">{automation.status}</div>
              <p className="text-xs text-muted-foreground">
                {automation.publishedAt
                  ? `Published ${formatDistanceToNow(new Date(automation.publishedAt as string), { addSuffix: true })}`
                  : 'Not published'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Runs</CardTitle>
              <Zap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{runStats.total || 0}</div>
              <p className="text-xs text-muted-foreground">
                {runStats.running || 0} running, {runStats.waiting || 0} waiting
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{runStats.successRate?.toFixed(1) || '0'}%</div>
              <p className="text-xs text-muted-foreground">
                {runStats.completed || 0} completed, {runStats.failed || 0} failed
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Duration</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {runStats.averageDurationMs ? formatDuration(runStats.averageDurationMs) : 'N/A'}
              </div>
              <p className="text-xs text-muted-foreground">Average completion time</p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Analytics */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="runs">Run History</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Automation Information</CardTitle>
                <CardDescription>Basic details about this automation</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">{automation.name}</p>
                  </div>
                  {automation.description && (
                    <div>
                      <p className="text-sm text-muted-foreground">Description</p>
                      <p className="font-medium">{automation.description}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-muted-foreground">Trigger Type</p>
                    <Badge variant="outline" className="mt-1">
                      {automation.triggerType?.replace(/_/g, ' ') || 'Manual'}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Version</p>
                    <p className="font-medium">v{automation.version || 1}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Created</p>
                    <p className="font-medium">
                      {automation.createdAt
                        ? formatDistanceToNow(new Date(automation.createdAt as string), { addSuffix: true })
                        : 'Unknown'}
                    </p>
                  </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Stats</CardTitle>
                <CardDescription>Performance summary</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Runs</p>
                    <p className="text-2xl font-bold">{runStats.total || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Completed</p>
                    <p className="text-2xl font-bold text-green-600">{runStats.completed || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Failed</p>
                    <p className="text-2xl font-bold text-red-600">{runStats.failed || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Active</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {(runStats.running || 0) + (runStats.waiting || 0)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
                <CardDescription>Detailed analytics and performance data</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <p className="text-sm font-medium mb-2">Run Statistics</p>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Total Runs</span>
                        <span className="font-medium">{runStats.total || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Completed</span>
                        <span className="font-medium text-green-600">{runStats.completed || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Failed</span>
                        <span className="font-medium text-red-600">{runStats.failed || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Running</span>
                        <span className="font-medium text-blue-600">{runStats.running || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Waiting</span>
                        <span className="font-medium text-yellow-600">{runStats.waiting || 0}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-medium mb-2">Performance</p>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Success Rate</span>
                        <span className="font-medium">{runStats.successRate?.toFixed(1) || '0'}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm text-muted-foreground">Average Duration</span>
                        <span className="font-medium">
                          {runStats.averageDurationMs ? formatDuration(runStats.averageDurationMs) : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {runStats.total === 0 && (
                  <div className="text-center py-8 border-t">
                    <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-sm text-muted-foreground">
                      No runs yet. This automation will start running when triggered.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="runs" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Run History</CardTitle>
                <CardDescription>Recent automation runs and their status</CardDescription>
              </CardHeader>
              <CardContent>
                {runs.length === 0 ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-sm text-muted-foreground">No runs yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {runs.map((run: {
                      id: string;
                      status: string;
                      contactId: string;
                      contact?: { email?: string; firstName?: string };
                      startedAt?: string | null;
                      completedAt?: string | null;
                      errorMessage?: string | null;
                    }) => {
                      const StatusIcon = runStatusColors[run.status]?.icon || AlertCircle;
                      const statusColor = runStatusColors[run.status] || { bg: 'bg-gray-100', text: 'text-gray-800' };

                      return (
                        <div
                          key={run.id}
                          className={`p-4 rounded-lg border ${statusColor.bg} ${statusColor.text}`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <StatusIcon className="h-5 w-5" />
                              <div>
                                <p className="font-medium capitalize">{run.status}</p>
                                <p className="text-xs opacity-75">
                                  Contact: {run.contact?.email || run.contact?.firstName || run.contactId}
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-medium">
                                {run.startedAt
                                  ? formatDistanceToNow(new Date(run.startedAt), { addSuffix: true })
                                  : 'Unknown'}
                              </p>
                              {run.completedAt && run.startedAt && (
                                <p className="text-xs opacity-75">
                                  Duration:{' '}
                                  {formatDuration(
                                    new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime(),
                                  )}
                                </p>
                              )}
                            </div>
                          </div>
                          {run.errorMessage && (
                            <div className="mt-2 p-2 bg-red-50 rounded text-sm text-red-800">
                              <p className="font-medium">Error:</p>
                              <p>{run.errorMessage}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
