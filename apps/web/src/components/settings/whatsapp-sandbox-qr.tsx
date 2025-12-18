'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

export function WhatsAppSandboxQr({ workspaceId }: { workspaceId: string }) {
  const { toast } = useToast();
  const { data, isLoading } = useQuery<{
    phoneNumberId: string;
    displayPhoneNumber: string | null;
    verifiedName: string | null;
    waMeUrl: string | null;
    defaultText: string;
  }>({
    queryKey: ['providers', 'whatsapp', 'sandbox', 'sender'],
    queryFn: async () => api.get(`/workspaces/${workspaceId}/providers/whatsapp/sandbox/sender`),
    enabled: !!workspaceId,
  });

  const waMeUrl = data?.waMeUrl || '';
  const qrUrl = waMeUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(waMeUrl)}`
    : '';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Badge variant="secondary">Recommended</Badge>
        <p className="text-sm text-muted-foreground">
          Step 1: Message the sandbox number once (opens WhatsApp 24h window).
        </p>
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading sandbox sender…</p> : null}

      {data?.displayPhoneNumber ? (
        <div className="text-sm">
          Sandbox sender: <span className="font-medium">{data.displayPhoneNumber}</span>
          {data.verifiedName ? <span className="text-muted-foreground"> ({data.verifiedName})</span> : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Sandbox sender is not configured. Set `META_WHATSAPP_PHONE_NUMBER_ID` and `META_WHATSAPP_ACCESS_TOKEN`.
        </p>
      )}

      {qrUrl ? (
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          <img
            src={qrUrl}
            alt="WhatsApp Sandbox QR"
            width={220}
            height={220}
            className="rounded-lg border bg-white"
          />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Scan this QR and send <span className="font-medium">“{data?.defaultText || 'Hi'}”</span>.
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!waMeUrl) return;
                  window.open(waMeUrl, '_blank', 'noreferrer');
                }}
                disabled={!waMeUrl}
              >
                Open WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!waMeUrl) return;
                  navigator.clipboard.writeText(waMeUrl);
                  toast({ title: 'Link copied' });
                }}
                disabled={!waMeUrl}
              >
                Copy link
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}


