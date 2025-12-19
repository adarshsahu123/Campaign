'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { BarChart3, CheckCircle2, XCircle, Clock, Zap, ChevronDown, ChevronUp } from 'lucide-react';

interface RunStatisticsOverlayProps {
  automationId: string;
  show?: boolean;
}

export function RunStatisticsOverlay({ automationId, show = true }: RunStatisticsOverlayProps) {
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id;
  const [isMinimized, setIsMinimized] = useState(true);

  const { data: analytics, isLoading } = useQuery<{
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
    enabled: !!workspaceId && !!automationId && show,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  if (!show || !automationId) {
    return null;
  }

  const runStats = analytics?.runs || {
    total: 0,
    completed: 0,
    failed: 0,
    running: 0,
    waiting: 0,
    successRate: 0,
    averageDurationMs: 0,
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  return (
    <div className="absolute top-4 left-4 z-10">
      <Card className={`bg-card/95 backdrop-blur-sm border border-border shadow-lg transition-all duration-200 ${isMinimized ? 'w-auto' : 'w-80'}`}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Run Statistics
            </CardTitle>
            <div className="flex items-center gap-2">
              {!isMinimized && analytics && (
                <Badge variant={analytics.automation.status === 'ACTIVE' ? 'default' : 'secondary'}>
                  {analytics.automation.status}
                </Badge>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setIsMinimized(!isMinimized)}
              >
                {isMinimized ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronUp className="h-3 w-3" />
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        {!isMinimized && (
          <CardContent className="space-y-4">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : (
            <>
              {/* Quick Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Zap className="h-3 w-3" />
                    Total Runs
                  </div>
                  <div className="text-lg font-bold">{runStats.total || 0}</div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CheckCircle2 className="h-3 w-3 text-green-600" />
                    Success Rate
                  </div>
                  <div className="text-lg font-bold">{runStats.successRate?.toFixed(1) || '0'}%</div>
                </div>
              </div>

              {/* Status Breakdown */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-green-600" />
                    <span className="text-muted-foreground">Completed</span>
                  </div>
                  <span className="font-medium">{runStats.completed || 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <XCircle className="h-3 w-3 text-red-600" />
                    <span className="text-muted-foreground">Failed</span>
                  </div>
                  <span className="font-medium">{runStats.failed || 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3 w-3 text-blue-600" />
                    <span className="text-muted-foreground">Active</span>
                  </div>
                  <span className="font-medium">{(runStats.running || 0) + (runStats.waiting || 0)}</span>
                </div>
              </div>

              {/* Performance */}
              {runStats.averageDurationMs > 0 && (
                <div className="pt-2 border-t">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Avg Duration</span>
                    <span className="font-medium">{formatDuration(runStats.averageDurationMs)}</span>
                  </div>
                </div>
              )}

              {runStats.total === 0 && (
                <div className="pt-2 border-t text-center">
                  <p className="text-xs text-muted-foreground">No runs yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Statistics will appear here once the automation runs
                  </p>
                </div>
              )}
            </>
          )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}

