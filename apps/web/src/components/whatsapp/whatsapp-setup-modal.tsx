'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { MessageCircle, Settings2 } from 'lucide-react';

export function WhatsAppSetupModal({
  open,
  onOpenChange,
  isTrial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isTrial: boolean;
}) {
  const router = useRouter();

  const defaultTab = useMemo(() => (isTrial ? 'sandbox' : 'business'), [isTrial]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            Set up WhatsApp
          </DialogTitle>
          <DialogDescription>
            WhatsApp needs a sender setup. Pick a fast sandbox test or connect your business number.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {isTrial ? (
            <div className="rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">Sandbox (recommended)</div>
                <Badge variant="secondary">60 seconds</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Scan QR → send “Hi” → send test message.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">Business WhatsApp</div>
                <Badge variant="secondary">Go live</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Connect Meta Cloud API so you can message customers.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
              router.push(`/settings/integrations?tab=${defaultTab}`);
            }}
          >
            <Settings2 className="h-4 w-4 mr-2" />
            Open setup
          </Button>
          <Button
            type="button"
            onClick={() => {
              onOpenChange(false);
              router.push(`/settings/integrations?tab=sandbox`);
            }}
            disabled={!isTrial}
          >
            Start with Sandbox
          </Button>
          <Button
            type="button"
            onClick={() => {
              onOpenChange(false);
              router.push(`/settings/integrations?tab=business`);
            }}
          >
            Connect Business
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


