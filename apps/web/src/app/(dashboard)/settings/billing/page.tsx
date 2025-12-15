'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  CreditCard, 
  Calendar, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  ExternalLink,
  TrendingUp,
  Users,
  Mail,
  MessageSquare,
  Zap,
} from 'lucide-react';
import type { Subscription, TrialStatus, UsageStatus, Invoice } from '@/types/api';
import { format } from 'date-fns';
import Link from 'next/link';

export default function BillingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch subscription data
  const { data: subscription, isLoading: subscriptionLoading } = useQuery<Subscription>({
    queryKey: ['billing', 'subscription'],
    queryFn: async () => {
      const response = await api.get<Subscription>('/billing/subscription');
      return response;
    },
  });

  // Fetch trial status
  const { data: trialStatus, isLoading: trialLoading } = useQuery<TrialStatus>({
    queryKey: ['billing', 'trial-status'],
    queryFn: async () => {
      const response = await api.get<TrialStatus>('/billing/trial-status');
      return response;
    },
  });

  // Fetch usage status
  const { data: usageStatus, isLoading: usageLoading } = useQuery<UsageStatus>({
    queryKey: ['billing', 'usage'],
    queryFn: async () => {
      const response = await api.get<UsageStatus>('/billing/usage');
      return response;
    },
  });

  // Fetch invoices
  const { data: invoices, isLoading: invoicesLoading } = useQuery<Invoice[]>({
    queryKey: ['billing', 'invoices'],
    queryFn: async () => {
      const response = await api.get<Invoice[]>('/billing/invoices');
      return response;
    },
  });

  const isLoading = subscriptionLoading || trialLoading || usageLoading || invoicesLoading;

  const getPlanName = (plan: string) => {
    const planNames: Record<string, string> = {
      TRIAL: 'Free Trial',
      STARTER: 'Starter',
      PRO: 'Pro',
      AGENCY: 'Agency',
      ENTERPRISE: 'Enterprise',
    };
    return planNames[plan] || plan;
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      ACTIVE: { label: 'Active', variant: 'default' },
      PAST_DUE: { label: 'Past Due', variant: 'destructive' },
      CANCELLED: { label: 'Cancelled', variant: 'secondary' },
      PAUSED: { label: 'Paused', variant: 'outline' },
    };
    return statusConfig[status] || { label: status, variant: 'secondary' as const };
  };

  const formatCurrency = (amount: number, currency: string = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
    }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Header title="Billing & Subscription" />
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-48 mt-2" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-20" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Header title="Billing & Subscription" description="Manage your subscription, payment methods, and invoices" />

      {/* Trial Status Alert */}
      {trialStatus?.isTrialActive && (
        <Alert>
          <Clock className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <div>
                <strong>Free Trial Active</strong> - {trialStatus.daysRemaining} days remaining
                {trialStatus.trialEndAt && (
                  <span className="text-muted-foreground ml-2">
                    (Expires {format(new Date(trialStatus.trialEndAt), 'MMM dd, yyyy')})
                  </span>
                )}
              </div>
              <Button asChild size="sm">
                <Link href="/pricing">Upgrade Now</Link>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Current Plan */}
        <Card>
          <CardHeader>
            <CardTitle>Current Plan</CardTitle>
            <CardDescription>Your active subscription details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {subscription && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold">{getPlanName(subscription.plan)}</div>
                    <Badge className="mt-2" variant={getStatusBadge(subscription.subscriptionStatus).variant}>
                      {getStatusBadge(subscription.subscriptionStatus).label}
                    </Badge>
                  </div>
                </div>

                {subscription.currentPeriodStart && subscription.currentPeriodEnd && (
                  <div className="text-sm text-muted-foreground">
                    <Calendar className="inline h-4 w-4 mr-1" />
                    Billing period: {format(new Date(subscription.currentPeriodStart), 'MMM dd')} - {format(new Date(subscription.currentPeriodEnd), 'MMM dd, yyyy')}
                  </div>
                )}

                <Button asChild className="w-full">
                  <Link href="/pricing">Change Plan</Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Usage Overview */}
        <Card>
          <CardHeader>
            <CardTitle>Usage Overview</CardTitle>
            <CardDescription>Your current usage vs plan limits</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {usageStatus && (
              <>
                <UsageBar
                  label="Contacts"
                  current={usageStatus.metrics.contacts}
                  limit={usageStatus.limits.contacts}
                  percentage={usageStatus.usagePercentages.contacts}
                  isOverLimit={usageStatus.isOverLimit.contacts}
                  icon={Users}
                />
                <UsageBar
                  label="Emails"
                  current={usageStatus.metrics.emailsSent}
                  limit={usageStatus.limits.emailsPerMonth}
                  percentage={usageStatus.usagePercentages.emails}
                  isOverLimit={usageStatus.isOverLimit.emails}
                  icon={Mail}
                />
                <UsageBar
                  label="SMS"
                  current={usageStatus.metrics.smsSent}
                  limit={usageStatus.limits.smsPerMonth}
                  percentage={usageStatus.usagePercentages.sms}
                  isOverLimit={usageStatus.isOverLimit.sms}
                  icon={MessageSquare}
                />
                <UsageBar
                  label="Automations"
                  current={usageStatus.metrics.automations}
                  limit={usageStatus.limits.automations}
                  percentage={usageStatus.usagePercentages.automations}
                  isOverLimit={usageStatus.isOverLimit.automations}
                  icon={Zap}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Invoices */}
      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
          <CardDescription>Your billing history</CardDescription>
        </CardHeader>
        <CardContent>
          {invoicesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : invoices && invoices.length > 0 ? (
            <div className="space-y-2">
              {invoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="font-medium">{invoice.invoiceNumber}</div>
                      <div className="text-sm text-muted-foreground">
                        {format(new Date(invoice.periodStart), 'MMM dd')} - {format(new Date(invoice.periodEnd), 'MMM dd, yyyy')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="font-medium">{formatCurrency(invoice.total, invoice.currency)}</div>
                      <Badge
                        variant={
                          invoice.status === 'PAID'
                            ? 'default'
                            : invoice.status === 'PENDING'
                            ? 'secondary'
                            : 'destructive'
                        }
                        className="text-xs"
                      >
                        {invoice.status}
                      </Badge>
                    </div>
                    {invoice.pdfUrl && (
                      <Button variant="ghost" size="sm" asChild>
                        <a href={invoice.pdfUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No invoices yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function UsageBar({
  label,
  current,
  limit,
  percentage,
  isOverLimit,
  icon: Icon,
}: {
  label: string;
  current: number;
  limit: number;
  percentage: number;
  isOverLimit: boolean;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const displayLimit = limit === Number.MAX_SAFE_INTEGER ? 'Unlimited' : limit.toLocaleString();
  const displayCurrent = current.toLocaleString();

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <span>{label}</span>
        </div>
        <span className={isOverLimit ? 'text-destructive font-medium' : 'text-muted-foreground'}>
          {displayCurrent} / {displayLimit}
        </span>
      </div>
      <div className="w-full bg-muted rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all ${
            isOverLimit
              ? 'bg-destructive'
              : percentage > 80
              ? 'bg-yellow-500'
              : 'bg-primary'
          }`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
    </div>
  );
}

