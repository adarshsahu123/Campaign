'use client';

import useSWR from 'swr';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';

interface UsageStatus {
  metrics: {
    emailsSent: number;
    smsSent: number;
    whatsappSent: number;
    contacts: number;
    automations: number;
  };
  limits: {
    emailsPerMonth: number;
    smsPerMonth: number;
    whatsappPerMonth: number;
    contacts: number;
    automations: number;
  };
}

const fetcher = async (url: string) => {
  return api.get<UsageStatus>(url);
};

export function useUsage() {
  const { tenant } = useAuthStore();
  
  const { data, error, isLoading, mutate } = useSWR<UsageStatus>(
    '/billing/usage',
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  );

  // Calculate days remaining in trial from tenant data
  const getDaysRemaining = () => {
    if (!tenant?.trialEndAt) return null;
    const trialEnd = new Date(tenant.trialEndAt);
    const now = new Date();
    const diffTime = trialEnd.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  const daysRemaining = getDaysRemaining();
  const isTrialActive = tenant?.plan === 'TRIAL' && daysRemaining !== null && daysRemaining > 0;

  return {
    usage: data,
    isLoading,
    error,
    refresh: mutate,
    daysRemaining,
    isTrialActive,
  };
}

