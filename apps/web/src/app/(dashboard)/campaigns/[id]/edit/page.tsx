'use client';

import { use } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface Campaign {
  id: string;
  name: string;
  channel: string;
  status: string;
}

export default function EditCampaignPage() {
  const params = useParams();
  const router = useRouter();
  const { workspace } = useAuthStore();
  const campaignId = params.id as string;

  // Fetch campaign details
  const { data: campaign, isLoading } = useQuery<Campaign>({
    queryKey: ['campaign', campaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${campaignId}?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!campaignId,
  });

  if (isLoading) {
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

  // For now, redirect to the campaign creation page with pre-filled data
  // In the future, this can be a dedicated edit page
  if (typeof window !== 'undefined') {
    router.push(`/campaigns/new?edit=${campaign.id}`);
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  );
}

