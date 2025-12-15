'use client';

import React from 'react';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { BarChart3, TrendingUp, Users, Mail, Zap } from 'lucide-react';

export default function AnalyticsPage() {
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id;

  // Fetch campaign stats
  const { data: campaignStats, isLoading: isLoadingCampaigns } = useQuery<{
    totalCampaigns?: number;
    totalSent?: number;
    totalOpened?: number;
    totalClicked?: number;
  } | null>({
    queryKey: ['campaign-stats', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return null;
      try {
        return await api.get(`/campaigns/stats?workspaceId=${workspaceId}`);
      } catch (error: any) {
        if (error?.response?.status === 403) {
          return null;
        }
        throw error;
      }
    },
    enabled: !!workspaceId,
  });

  // Fetch automation stats
  const { data: automations = [], isLoading: isLoadingAutomations } = useQuery<Automation[]>({
    queryKey: ['automations', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return [];
      try {
        return await api.get(`/automations?workspaceId=${workspaceId}`);
      } catch (error: any) {
        if (error?.response?.status === 403) {
          return [];
        }
        throw error;
      }
    },
    enabled: !!workspaceId,
  });

  // Fetch contact stats
  const { data: contactStats, isLoading: isLoadingContacts } = useQuery<{
    total?: number;
    subscribed?: number;
    withEmail?: number;
    withPhone?: number;
  } | null>({
    queryKey: ['contact-stats', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return null;
      try {
        return await api.get(`/contacts/stats?workspaceId=${workspaceId}`);
      } catch (error: any) {
        if (error?.response?.status === 403) {
          return null;
        }
        throw error;
      }
    },
    enabled: !!workspaceId,
  });

  const isLoading = isLoadingCampaigns || isLoadingAutomations || isLoadingContacts;

  if (isLoading) {
    return (
      <>
        <Header title="Analytics" description="Track your marketing performance and insights" />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Loading analytics...</div>
        </div>
      </>
    );
  }

  const totalCampaigns = campaignStats?.totalCampaigns || 0;
  const totalSent = campaignStats?.totalSent || 0;
  const totalOpened = campaignStats?.totalOpened || 0;
  const totalClicked = campaignStats?.totalClicked || 0;
  const openRate = totalSent > 0 ? ((totalOpened / totalSent) * 100).toFixed(1) : '0';
  const clickRate = totalSent > 0 ? ((totalClicked / totalSent) * 100).toFixed(1) : '0';

  const totalContacts = contactStats?.total || 0;
  const automationsList: Automation[] = automations || [];
  const activeAutomations = automationsList.filter((a: Automation) => a.status === 'ACTIVE').length;
  const totalAutomationRuns = automationsList.reduce((sum: number, a: Automation) => sum + (a.totalRuns || 0), 0);

  return (
    <>
      <Header title="Analytics" description="Track your marketing performance and insights" />
      <div className="p-6 space-y-6">
        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
              <Mail className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalCampaigns}</div>
              <p className="text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalContacts}</div>
              <p className="text-xs text-muted-foreground">In your workspace</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Open Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{openRate}%</div>
              <p className="text-xs text-muted-foreground">
                {totalOpened.toLocaleString()} of {totalSent.toLocaleString()} opened
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Click Rate</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{clickRate}%</div>
              <p className="text-xs text-muted-foreground">
                {totalClicked.toLocaleString()} of {totalSent.toLocaleString()} clicked
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Analytics */}
        <Tabs defaultValue="campaigns" className="space-y-4">
          <TabsList>
            <TabsTrigger value="campaigns">Campaign Analytics</TabsTrigger>
            <TabsTrigger value="automations">Automation Analytics</TabsTrigger>
            <TabsTrigger value="contacts">Contact Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="campaigns" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Campaign Performance</CardTitle>
                <CardDescription>Overview of your email campaign metrics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Sent</p>
                    <p className="text-2xl font-bold">{totalSent.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Opened</p>
                    <p className="text-2xl font-bold">{totalOpened.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Clicked</p>
                    <p className="text-2xl font-bold">{totalClicked.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Open Rate</p>
                    <p className="text-2xl font-bold">{openRate}%</p>
                  </div>
                </div>
                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    💡 <strong>Tip:</strong> View detailed analytics for individual campaigns by opening a campaign and clicking the "Analytics" tab.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="automations" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Automation Performance</CardTitle>
                <CardDescription>Overview of your automation workflows</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Active Automations</p>
                    <p className="text-2xl font-bold">{activeAutomations}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Runs</p>
                    <p className="text-2xl font-bold">{totalAutomationRuns.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Automations</p>
                    <p className="text-2xl font-bold">{automationsList.length}</p>
                  </div>
                </div>
                {automationsList.length > 0 && (
                  <div className="pt-4 border-t">
                    <p className="text-sm text-muted-foreground mb-2">Automation List:</p>
                    <div className="space-y-2">
                      {automationsList.slice(0, 5).map((automation) => (
                        <div key={automation.id} className="flex items-center justify-between p-2 bg-muted rounded">
                          <div>
                            <p className="font-medium">{automation.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {automation.totalRuns || 0} runs • {automation.status}
                            </p>
                          </div>
                          <Zap className="h-4 w-4 text-muted-foreground" />
                        </div>
                      ))}
                    </div>
                    <p className="text-sm text-muted-foreground mt-4">
                      💡 <strong>Tip:</strong> Click on an automation to view detailed analytics including success rates and run history.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contacts" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Contact Analytics</CardTitle>
                <CardDescription>Overview of your contact database</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Contacts</p>
                    <p className="text-2xl font-bold">{contactStats?.total || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Active</p>
                    <p className="text-2xl font-bold">{contactStats?.subscribed || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">With Email</p>
                    <p className="text-2xl font-bold">{contactStats?.withEmail || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">With Phone</p>
                    <p className="text-2xl font-bold">{contactStats?.withPhone || 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
