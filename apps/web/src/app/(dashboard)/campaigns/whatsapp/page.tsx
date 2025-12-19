'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { WhatsAppSetupModal } from '@/components/whatsapp/whatsapp-setup-modal';

export default function WhatsAppCampaignsPage() {
  const router = useRouter();
  const { workspace, tenant } = useAuthStore();
  const [showWhatsAppSetup, setShowWhatsAppSetup] = useState(false);

  const isTrial = tenant?.plan === 'TRIAL';

  const { data: waProviderConfig } = useQuery<{
    provider: 'meta' | null;
    phoneNumberId?: string | null;
    isActive: boolean;
    hasAccessToken: boolean;
  }>({
    queryKey: ['providers', 'whatsapp', workspace?.id],
    queryFn: async () => {
      if (!workspace?.id) return { provider: null, isActive: false, hasAccessToken: false, phoneNumberId: null };
      return api.get(`/workspaces/${workspace.id}/providers/whatsapp`);
    },
    enabled: !!workspace?.id,
  });

  const { data: waSandboxStatus } = useQuery<{ verifiedPhones: string[] }>({
    queryKey: ['providers', 'whatsapp', 'sandbox', workspace?.id],
    queryFn: async () => {
      if (!workspace?.id) return { verifiedPhones: [] };
      return api.get(`/workspaces/${workspace.id}/providers/whatsapp/sandbox`);
    },
    enabled: !!workspace?.id && isTrial,
  });
  
  useEffect(() => {
    // Gate WhatsApp entry with setup modal (competitor-style)
    const isConnected =
      !!waProviderConfig?.isActive &&
      !!waProviderConfig?.hasAccessToken &&
      !!waProviderConfig?.phoneNumberId;

    if (isConnected) {
      router.replace('/campaigns?channel=whatsapp');
      return;
    }

    if (isTrial) {
      const verifiedPhones = waSandboxStatus?.verifiedPhones || [];
      if (verifiedPhones.length > 0) {
        router.replace('/campaigns?channel=whatsapp');
        return;
      }
    }

    setShowWhatsAppSetup(true);
  }, [router, waProviderConfig, waSandboxStatus, isTrial]);
  
  return (
    <>
      <WhatsAppSetupModal
        open={showWhatsAppSetup}
        onOpenChange={(open) => {
          setShowWhatsAppSetup(open);
          // If user closes modal, take them to general campaigns list
          if (!open) router.replace('/campaigns');
        }}
        isTrial={!!isTrial}
      />
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    </>
  );
}

