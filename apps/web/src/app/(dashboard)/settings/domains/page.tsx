'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle, XCircle, AlertCircle, Copy, RefreshCw, Trash2, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';

interface Domain {
  id: string;
  domain: string;
  isVerified: boolean;
  verifiedAt: string | null;
  dkimVerified: boolean;
  spfVerified: boolean;
  dmarcVerified: boolean;
  isDefault: boolean;
  warmupStatus: string;
  warmupDay: number;
  dailySendLimit: number;
  createdAt: string;
}

interface DNSRecord {
  type: string;
  name: string;
  value: string;
}

interface DNSRecords {
  verification: DNSRecord;
  spf: DNSRecord;
  dkim: DNSRecord[];
  dmarc: DNSRecord;
}

export default function DomainsPage() {
  const queryClient = useQueryClient();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const [showAddDomain, setShowAddDomain] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState<Domain | null>(null);
  const [newDomainName, setNewDomainName] = useState('');

  // Fetch all domains
  const { data: domains, isLoading } = useQuery<Domain[]>({
    queryKey: ['domains', workspace?.id],
    queryFn: async () => {
      const response = await api.get<Domain[]>(`/domains?workspaceId=${workspace?.id}`);
      return response;
    },
    enabled: !!workspace?.id,
  });

  // Add domain mutation
  const addDomainMutation = useMutation({
    mutationFn: async (domain: string) => {
      const response = await api.post<Domain>(`/domains?workspaceId=${workspace?.id}`, {
        domain,
        isDefault: (domains?.length || 0) === 0, // First domain is default
      });
      return response;
    },
    onSuccess: (data) => {
      toast({ title: `Domain ${data.domain} added successfully!` });
      queryClient.invalidateQueries({ queryKey: ['domains'] });
      setShowAddDomain(false);
      setNewDomainName('');
      setSelectedDomain(data); // Open the newly created domain
    },
    onError: (error: any) => {
      console.error('onError:', error);
      toast({
        title: 'Failed to add domain',
        description: error.response?.data?.message || error.message || 'Failed to add domain',
        variant: 'destructive',
      });
    },
  });

  // Delete domain mutation
  const deleteDomainMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/domains/${id}?workspaceId=${workspace?.id}`);
    },
    onSuccess: () => {
      toast({ title: 'Domain deleted successfully' });
      queryClient.invalidateQueries({ queryKey: ['domains'] });
      setSelectedDomain(null);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to delete domain',
        description: error.response?.data?.message || 'Failed to delete domain',
        variant: 'destructive',
      });
    },
  });

  // Set as default mutation
  const setDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/domains/${id}?workspaceId=${workspace?.id}`, {
        isDefault: true,
      });
    },
    onSuccess: () => {
      toast({ title: 'Default domain updated' });
      queryClient.invalidateQueries({ queryKey: ['domains'] });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update default domain',
        description: error.response?.data?.message || 'Failed to update default domain',
        variant: 'destructive',
      });
    },
  });

  const handleAddDomain = () => {
    if (!newDomainName.trim()) {
      toast({
        title: 'Please enter a valid domain name',
        variant: 'destructive',
      });
      return;
    }
    addDomainMutation.mutate(newDomainName.toLowerCase().trim());
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Email Authentication Setup</h1>
        <p className="text-muted-foreground">
          Configure SPF, DKIM, and DMARC records to improve email deliverability and prevent spoofing
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Domain List */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Your Domains</CardTitle>
              <Button size="sm" onClick={() => setShowAddDomain(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Domain
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading domains...</p>
            ) : !domains || domains.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground mb-4">No domains added yet</p>
                <Button onClick={() => setShowAddDomain(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Domain
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {domains.map((domain) => (
                  <button
                    key={domain.id}
                    onClick={() => setSelectedDomain(domain)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedDomain?.id === domain.id
                        ? 'bg-primary/10 border-primary'
                        : 'hover:bg-accent border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium truncate">{domain.domain}</span>
                      {domain.isDefault && (
                        <Star className="h-4 w-4 text-yellow-500 fill-current flex-shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {domain.isVerified ? (
                        <Badge variant="success" className="text-xs">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="text-xs">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Pending
                        </Badge>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Add Domain Form */}
            {showAddDomain && (
              <div className="mt-4 p-4 border border-dashed rounded-lg">
                <Label htmlFor="domain-name">Domain Name</Label>
                <Input
                  id="domain-name"
                  placeholder="example.com"
                  value={newDomainName}
                  onChange={(e) => setNewDomainName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleAddDomain();
                    }
                  }}
                  className="mt-2"
                />
                <div className="flex gap-2 mt-3">
                  <Button
                    size="sm"
                    onClick={handleAddDomain}
                    disabled={addDomainMutation.isPending}
                    className="flex-1"
                  >
                    {addDomainMutation.isPending ? 'Adding...' : 'Add Domain'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowAddDomain(false);
                      setNewDomainName('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Domain Details & DNS Setup */}
        <div className="lg:col-span-2">
          {selectedDomain ? (
            <DomainDetails
              domain={selectedDomain}
              workspaceId={workspace?.id || ''}
              onDelete={() => deleteDomainMutation.mutate(selectedDomain.id)}
              onSetDefault={() => setDefaultMutation.mutate(selectedDomain.id)}
              onRefresh={() => queryClient.invalidateQueries({ queryKey: ['domains'] })}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Setup Guide</CardTitle>
                <CardDescription>Select a domain to view DNS records and verification status</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm text-muted-foreground">
                  <p>
                    To improve your email deliverability and prevent spoofing, you need to set up email
                    authentication for your domain.
                  </p>
                  <div className="space-y-2">
                    <h3 className="font-medium text-foreground">What you'll need to do:</h3>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>Add your domain</li>
                      <li>Add DNS records provided to your domain registrar</li>
                      <li>Wait for DNS propagation (usually 15 minutes to 48 hours)</li>
                      <li>Verify your domain</li>
                    </ol>
                  </div>
                  <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <p className="font-medium text-blue-900 dark:text-blue-100 mb-2">💡 Why is this important?</p>
                    <ul className="space-y-1 text-blue-700 dark:text-blue-200">
                      <li>• <strong>Better deliverability:</strong> 90% more emails reach inbox</li>
                      <li>• <strong>Prevent spoofing:</strong> Protect your brand from phishing</li>
                      <li>• <strong>Required by Gmail/Yahoo:</strong> Mandatory as of 2024</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// Domain Details Component
function DomainDetails({
  domain,
  workspaceId,
  onDelete,
  onSetDefault,
  onRefresh,
}: {
  domain: Domain;
  workspaceId: string;
  onDelete: () => void;
  onSetDefault: () => void;
  onRefresh: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch DNS records
  const { data: dnsRecords } = useQuery<DNSRecords>({
    queryKey: ['dns-records', domain.id, workspaceId],
    queryFn: async () => {
      const response = await api.get<DNSRecords>(`/domains/${domain.id}/dns-records?workspaceId=${workspaceId}`);
      return response; // ✅ Return response directly
    },
    enabled: !!workspaceId,
  });

  // Verify domain mutation
  const verifyMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post<Domain>(`/domains/${domain.id}/verify?workspaceId=${workspaceId}`);
      return response; // ✅ Return response directly
    },
    onSuccess: (data) => {
      if (data.isVerified) {
        toast({ title: 'Domain verified successfully!' });
      } else {
        toast({
          title: 'Verification pending',
          description: 'Please check your DNS records.',
        });
      }
      queryClient.invalidateQueries({ queryKey: ['domains'] });
      onRefresh();
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to verify domain',
        description: error.response?.data?.message || 'Failed to verify domain',
        variant: 'destructive',
      });
    },
  });

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard!` });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <CardTitle className="text-2xl">{domain.domain}</CardTitle>
              {domain.isDefault && (
                <Badge variant="secondary">
                  <Star className="h-3 w-3 mr-1 fill-current" />
                  Default
                </Badge>
              )}
            </div>
            <CardDescription>
              {domain.isVerified ? 'Domain verified and ready to send emails' : 'Add DNS records to verify domain'}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => verifyMutation.mutate()}
              disabled={verifyMutation.isPending}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${verifyMutation.isPending ? 'animate-spin' : ''}`} />
              {verifyMutation.isPending ? 'Checking...' : 'Verify'}
            </Button>
            {!domain.isDefault && (
              <Button size="sm" variant="outline" onClick={onSetDefault}>
                <Star className="h-4 w-4 mr-2" />
                Set Default
              </Button>
            )}
            <Button size="sm" variant="destructive" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Verification Status */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <VerificationStatus
            label="Domain"
            verified={domain.isVerified}
            icon={domain.isVerified ? <CheckCircle className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
          />
          <VerificationStatus
            label="DKIM"
            verified={domain.dkimVerified}
            icon={domain.dkimVerified ? <CheckCircle className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
          />
          <VerificationStatus
            label="SPF"
            verified={domain.spfVerified}
            icon={domain.spfVerified ? <CheckCircle className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          />
        </div>

        {/* DNS Records */}
        <Tabs defaultValue="verification" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="verification">Verification</TabsTrigger>
            <TabsTrigger value="spf">SPF</TabsTrigger>
            <TabsTrigger value="dkim">DKIM</TabsTrigger>
            <TabsTrigger value="dmarc">DMARC</TabsTrigger>
          </TabsList>

          <TabsContent value="verification" className="space-y-4">
            <DNSRecordCard
              record={dnsRecords?.verification}
              onCopy={() =>
                copyToClipboard(
                  dnsRecords?.verification?.value || '',
                  'Verification record',
                )
              }
            />
          </TabsContent>

          <TabsContent value="spf" className="space-y-4">
            <DNSRecordCard
              record={dnsRecords?.spf}
              onCopy={() => copyToClipboard(dnsRecords?.spf?.value || '', 'SPF record')}
            />
            <InfoBox>
              <strong>What is SPF?</strong> Sender Policy Framework (SPF) helps prevent spammers from sending
              emails on behalf of your domain.
            </InfoBox>
          </TabsContent>

          <TabsContent value="dkim" className="space-y-4">
            {dnsRecords?.dkim?.map((record, index) => (
              <DNSRecordCard
                key={index}
                record={record}
                onCopy={() => copyToClipboard(record.value, `DKIM record ${index + 1}`)}
                label={`DKIM Token ${index + 1}`}
              />
            ))}
            <InfoBox>
              <strong>What is DKIM?</strong> DomainKeys Identified Mail (DKIM) adds a digital signature to your
              emails to verify they haven't been tampered with.
            </InfoBox>
          </TabsContent>

          <TabsContent value="dmarc" className="space-y-4">
            <DNSRecordCard
              record={dnsRecords?.dmarc}
              onCopy={() => copyToClipboard(dnsRecords?.dmarc?.value || '', 'DMARC record')}
            />
            <InfoBox>
              <strong>What is DMARC?</strong> Domain-based Message Authentication, Reporting & Conformance (DMARC)
              tells email providers what to do if SPF or DKIM checks fail.
            </InfoBox>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

// DNS Record Card Component
function DNSRecordCard({
  record,
  onCopy,
  label,
}: {
  record?: DNSRecord;
  onCopy: () => void;
  label?: string;
}) {
  if (!record) return null;

  return (
    <div className="border rounded-lg p-4 space-y-3">
      {label && <p className="font-medium text-sm">{label}</p>}
      <div className="grid grid-cols-[80px_1fr] gap-x-4 gap-y-2 text-sm">
        <span className="text-muted-foreground">Type:</span>
        <code className="bg-muted px-2 py-1 rounded">{record.type}</code>

        <span className="text-muted-foreground">Name:</span>
        <code className="bg-muted px-2 py-1 rounded break-all">{record.name}</code>

        <span className="text-muted-foreground">Value:</span>
        <div className="flex items-start gap-2">
          <code className="bg-muted px-2 py-1 rounded break-all flex-1">{record.value}</code>
          <Button size="sm" variant="outline" onClick={onCopy} className="flex-shrink-0">
            <Copy className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// Verification Status Component
function VerificationStatus({
  label,
  verified,
  icon,
}: {
  label: string;
  verified: boolean;
  icon: React.ReactNode;
}) {
  return (
    <div className={`border rounded-lg p-3 ${verified ? 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800' : 'bg-gray-50 border-gray-200 dark:bg-gray-900 dark:border-gray-800'}`}>
      <div className="flex items-center gap-2">
        <div className={verified ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-600'}>
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className={`text-xs ${verified ? 'text-green-600 dark:text-green-400' : 'text-gray-500'}`}>
            {verified ? 'Verified' : 'Pending'}
          </p>
        </div>
      </div>
    </div>
  );
}

// Info Box Component
function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-4 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-900 dark:text-blue-100">
      {children}
    </div>
  );
}

