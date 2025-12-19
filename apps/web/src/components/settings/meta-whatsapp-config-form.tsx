'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, ExternalLink, Eye, EyeOff, RefreshCw, Save } from 'lucide-react';
import { api } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

type WhatsAppConfigPublic = {
  provider: 'meta' | null;
  phoneNumberId?: string | null;
  businessAccountId?: string | null;
  apiVersion?: string | null;
  isActive: boolean;
  verifiedAt?: string | null;
  hasAccessToken: boolean;
};

export function MetaWhatsAppConfigForm({ workspaceId }: { workspaceId: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showToken, setShowToken] = useState(false);

  const [accessToken, setAccessToken] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [businessAccountId, setBusinessAccountId] = useState('');
  const [apiVersion, setApiVersion] = useState('v21.0');
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useQuery<WhatsAppConfigPublic>({
    queryKey: ['providers', 'whatsapp', workspaceId],
    queryFn: async () => api.get(`/workspaces/${workspaceId}/providers/whatsapp`),
    enabled: !!workspaceId,
  });

  useEffect(() => {
    if (!data) return;
    setPhoneNumberId(data.phoneNumberId || '');
    setBusinessAccountId(data.businessAccountId || '');
    setApiVersion(data.apiVersion || 'v21.0');
    setIsActive(data.isActive ?? true);
    // we intentionally do NOT set accessToken from API
  }, [data]);

  const canTest = useMemo(() => !!accessToken && !!phoneNumberId, [accessToken, phoneNumberId]);
  const canSave = useMemo(() => !!phoneNumberId, [phoneNumberId]);

  const testMutation = useMutation({
    mutationFn: async () => {
      return api.post(`/workspaces/${workspaceId}/providers/whatsapp/test`, {
        accessToken,
        phoneNumberId,
        apiVersion,
      });
    },
    onSuccess: (res: any) => {
      toast({
        title: 'WhatsApp connection looks good',
      });
      if (res?.phone?.display_phone_number) {
        toast({
          title: 'Sender',
          description: res.phone.display_phone_number,
        });
      }
    },
    onError: (err: any) => {
      toast({
        title: 'Failed to test WhatsApp config',
        description: err?.message || 'Please check token and Phone Number ID',
        variant: 'destructive',
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      return api.put(`/workspaces/${workspaceId}/providers/whatsapp`, {
        provider: 'meta',
        accessToken: accessToken || undefined, // optional; preserves existing if empty
        phoneNumberId,
        businessAccountId: businessAccountId || undefined,
        apiVersion,
        isActive,
      });
    },
    onSuccess: () => {
      toast({
        title: 'WhatsApp integration saved',
      });
      queryClient.invalidateQueries({ queryKey: ['providers', 'whatsapp', workspaceId] });
      setAccessToken('');
    },
    onError: (err: any) => {
      toast({
        title: 'Failed to save WhatsApp config',
        description: err?.message || 'Please try again',
        variant: 'destructive',
      });
    },
  });

  if (!workspaceId) {
    return <p className="text-sm text-muted-foreground">Select a workspace to configure WhatsApp.</p>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        {data?.isActive && data?.phoneNumberId ? (
          <Badge variant="success">
            <CheckCircle className="h-3 w-3 mr-1" />
            Connected
          </Badge>
        ) : (
          <Badge variant="warning">Not connected</Badge>
        )}
        {data?.hasAccessToken ? (
          <Badge variant="secondary">Token saved</Badge>
        ) : (
          <Badge variant="outline">No token saved</Badge>
        )}
        <a
          className="text-sm text-primary inline-flex items-center gap-1"
          href="https://developers.facebook.com/docs/whatsapp/cloud-api"
          target="_blank"
          rel="noreferrer"
        >
          Meta Cloud API docs <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading current configuration…</p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="wa-access-token">Access Token</Label>
        <div className="flex gap-2">
          <Input
            id="wa-access-token"
            type={showToken ? 'text' : 'password'}
            placeholder="EAAG... (System User token recommended)"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowToken((v) => !v)}
            aria-label={showToken ? 'Hide token' : 'Show token'}
          >
            {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Leave blank to keep the existing saved token. We never show the saved token back in UI.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="wa-phone-number-id">Phone Number ID</Label>
          <Input
            id="wa-phone-number-id"
            placeholder="1234567890"
            value={phoneNumberId}
            onChange={(e) => setPhoneNumberId(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="wa-waba-id">WhatsApp Business Account ID (optional)</Label>
          <Input
            id="wa-waba-id"
            placeholder="9876543210"
            value={businessAccountId}
            onChange={(e) => setBusinessAccountId(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="wa-api-version">Graph API Version</Label>
          <Input
            id="wa-api-version"
            placeholder="v21.0"
            value={apiVersion}
            onChange={(e) => setApiVersion(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="wa-active">Status</Label>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={isActive ? 'default' : 'outline'}
              onClick={() => setIsActive(true)}
            >
              Active
            </Button>
            <Button
              type="button"
              variant={!isActive ? 'default' : 'outline'}
              onClick={() => setIsActive(false)}
            >
              Disabled
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => testMutation.mutate()}
          disabled={!canTest || testMutation.isPending}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${testMutation.isPending ? 'animate-spin' : ''}`} />
          Test connection
        </Button>

        <Button
          type="button"
          onClick={() => saveMutation.mutate()}
          disabled={!canSave || saveMutation.isPending}
        >
          <Save className="h-4 w-4 mr-2" />
          Save
        </Button>
      </div>
    </div>
  );
}


