'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth-store';
import { MetaWhatsAppConfigForm } from '@/components/settings/meta-whatsapp-config-form';
import { WhatsAppSandboxVerify } from '@/components/settings/whatsapp-sandbox-verify';
import { WhatsAppSandboxQr } from '@/components/settings/whatsapp-sandbox-qr';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useSearchParams } from 'next/navigation';

export default function IntegrationsPage() {
  const { workspace, tenant } = useAuthStore();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');
  const defaultTab = tab === 'sandbox' || tab === 'business'
    ? tab
    : (tenant?.plan === 'TRIAL' ? 'sandbox' : 'business');

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Integrations</h1>
        <p className="text-muted-foreground">
          Connect your sending channels (Email, SMS, WhatsApp) to use your own business accounts.
        </p>
      </div>

      <div className="space-y-6">
        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sandbox">Sandbox (Start here)</TabsTrigger>
            <TabsTrigger value="business">Business WhatsApp (Go live)</TabsTrigger>
          </TabsList>

          <TabsContent value="sandbox" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>WhatsApp Sandbox</CardTitle>
                <CardDescription>
                  Fastest way to test. Scan the QR, send “Hi”, then you can send test messages.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <WhatsAppSandboxQr workspaceId={workspace?.id || ''} />

                <Accordion type="single" collapsible>
                  <AccordionItem value="verify">
                    <AccordionTrigger>Having trouble? Verify your number (optional)</AccordionTrigger>
                    <AccordionContent>
                      <WhatsAppSandboxVerify workspaceId={workspace?.id || ''} />
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            {tenant?.plan !== 'TRIAL' && (
              <Card>
                <CardHeader>
                  <CardTitle>Tip</CardTitle>
                  <CardDescription>
                    Sandbox is mainly for trials. For real customer messaging, connect your Business WhatsApp in the next tab.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="business" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>WhatsApp (Meta Cloud API)</CardTitle>
                <CardDescription>
                  Connect your WhatsApp Business sender so campaigns are sent from your business number.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MetaWhatsAppConfigForm workspaceId={workspace?.id || ''} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}


