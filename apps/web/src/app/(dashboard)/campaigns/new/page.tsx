'use client';

import { useState, useEffect, useRef } from 'react';
import { PageSuspense } from '@/components/ui/page-suspense';
import { useRouter, useSearchParams } from 'next/navigation';

// Mark page as dynamic to prevent static generation
export const dynamic = 'force-dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mail,
  MessageSquare,
  MessageCircle,
  X,
  Users,
  Calendar,
  Send,
  TestTube,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { EmailBuilderV3 as EmailBuilder, EmailBlock } from '@/components/email-builder/email-builder-v3';
import { SendTestEmailModal } from '@/components/campaigns/send-test-email-modal';
import { ValidationResults, ValidationIssue } from '@/components/campaigns/validation-results';
import { SaveTemplateDialog } from '@/components/templates/save-template-dialog';
import { WATemplateSelector } from '@/components/whatsapp/wa-template-selector';
import { WhatsAppSetupModal } from '@/components/whatsapp/whatsapp-setup-modal';
import { generateEmailHtml } from '@viziqo/shared';

interface WATemplate {
  id: string;
  workspaceId: string;
  name: string;
  bspTemplateId?: string | null;
  language?: string | null;
  category?: string | null;
  status?: string | null;
  variables?: Record<string, any> | null;
}

interface WATemplatesResponse {
  data: WATemplate[];
}

interface WizardStep {
  id: number;
  title: string;
  description: string;
}

interface ExistingCampaign {
  id: string;
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP';
  name: string;
  subject?: string;
  content: any;
  segmentId?: string;
  scheduleAt?: string;
  targetRules?: any;
}

interface Contact {
  id: string;
  email?: string;
  phone?: string;
}

interface ContactsResponse {
  data: Contact[];
  pagination: {
    total: number;
    page: number;
    limit: number;
  };
}

interface Segment {
  id: string;
  name: string;
  contactCount?: number;
  cachedCount?: number;
}

interface SegmentsResponse {
  data: Segment[];
  pagination: {
    total: number;
    page: number;
    limit: number;
  };
}

interface TemplateData {
  name: string;
  subject: string;
  blocks: EmailBlock[];
}

const steps: WizardStep[] = [
  { id: 1, title: 'Channel', description: 'Choose your channel' },
  { id: 2, title: 'Content', description: 'Create your message' },
  { id: 3, title: 'Audience', description: 'Select recipients' },
  { id: 4, title: 'Schedule', description: 'When to send' },
];

const channels = [
  { value: 'EMAIL', label: 'Email', icon: Mail, description: 'Send email campaigns' },
  { value: 'SMS', label: 'SMS', icon: MessageSquare, description: 'Send SMS messages' },
  { value: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle, description: 'Send WhatsApp messages' },
];

function NewCampaignPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { workspace, tenant } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showWhatsAppSetup, setShowWhatsAppSetup] = useState(false);

  // Get channel, edit ID, and template from URL query params
  const channelFromUrl = searchParams.get('channel') || '';
  const editCampaignId = searchParams.get('edit') || '';
  const templateName = searchParams.get('templateName') || '';
  const isEditMode = !!editCampaignId;

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    channel: channelFromUrl,
    name: '',
    subject: '',
    content: '',
    emailBlocks: [] as EmailBlock[],
    contactIds: [] as string[],
    segmentId: '',
    audienceType: 'contacts' as 'contacts' | 'segment',
    scheduleAt: '',
    sendNow: true,
    // WhatsApp template data
    waTemplate: null as any,
    waTemplateVariables: {} as Record<string, string>,
  });
  const [isTestEmailModalOpen, setIsTestEmailModalOpen] = useState(false);
  const [validationResults, setValidationResults] = useState<ValidationIssue[] | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);

  // Fetch email template from backend if templateName is provided
  const { data: templateData } = useQuery<TemplateData | null>({
    queryKey: ['system-template', templateName, channelFromUrl],
    queryFn: async () => {
      if (!templateName) return null;
      // Only fetch email templates from this endpoint
      if (channelFromUrl === 'WHATSAPP') {
        return null; // WhatsApp templates are selected via WATemplateSelector
      }
      const encodedName = encodeURIComponent(templateName);
      return api.get(`/templates/system/by-name/${encodedName}`) as Promise<TemplateData>;
    },
    enabled: !!templateName && !isEditMode && channelFromUrl !== 'WHATSAPP',
  });

  // Fetch WhatsApp template by name if templateName is provided and channel is WHATSAPP
  const { data: waTemplateData } = useQuery<WATemplate | null>({
    queryKey: ['wa-template-by-name', templateName, workspace?.id],
    queryFn: async () => {
      if (!templateName || !workspace?.id) return null;
      const params = new URLSearchParams({
        workspaceId: workspace.id,
      });
      const response = await api.get<WATemplatesResponse>(`/wa-templates?${params}`);
      // Find template by name
      const template = response.data?.find((t) => t.name === templateName);
      return template || null;
    },
    enabled: !!templateName && !isEditMode && channelFromUrl === 'WHATSAPP' && !!workspace?.id,
  });

  // Workspace WhatsApp integration status (used to block WhatsApp sending if not connected)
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
  const waProviderConfigLoaded = waProviderConfig !== undefined;

  // WhatsApp sandbox status (trial-only): which phones are verified to receive test messages
  const { data: waSandboxStatus } = useQuery<{ verifiedPhones: string[] }>({
    queryKey: ['providers', 'whatsapp', 'sandbox', workspace?.id],
    queryFn: async () => {
      if (!workspace?.id) return { verifiedPhones: [] };
      return api.get(`/workspaces/${workspace.id}/providers/whatsapp/sandbox`);
    },
    enabled: !!workspace?.id,
  });
  const waSandboxLoaded = waSandboxStatus !== undefined;

  const isTrial = tenant?.plan === 'TRIAL';
  const isWaConnected =
    !!waProviderConfig?.isActive &&
    !!waProviderConfig?.hasAccessToken &&
    !!waProviderConfig?.phoneNumberId;

  // Fetch campaign data if in edit mode
  const { data: existingCampaign, isLoading: isLoadingCampaign } = useQuery<ExistingCampaign>({
    queryKey: ['campaign', editCampaignId, workspace?.id],
    queryFn: async () => {
      return api.get(`/campaigns/${editCampaignId}?workspaceId=${workspace?.id}`);
    },
    enabled: isEditMode && !!workspace?.id && !!editCampaignId,
  });

  // Populate form when editing
  useEffect(() => {
    if (existingCampaign && isEditMode) {
      const content = existingCampaign.content;
      setFormData({
        channel: existingCampaign.channel,
        name: existingCampaign.name,
        subject: existingCampaign.subject || '',
        content: typeof content === 'string' ? content : content?.text || content?.html || '',
        emailBlocks: content?.blocks || [],
        contactIds: (existingCampaign.targetRules as any)?.contactIds || [],
        segmentId: existingCampaign.segmentId || '',
        audienceType: existingCampaign.segmentId ? 'segment' : 'contacts',
        scheduleAt: existingCampaign.scheduleAt ? new Date(existingCampaign.scheduleAt).toISOString().slice(0, 16) : '',
        sendNow: !existingCampaign.scheduleAt,
        waTemplate: null as any,
        waTemplateVariables: {} as Record<string, string>,
      });
      // In edit mode, skip channel selection and go to step 2 (content)
      setCurrentStep(2);
    }
  }, [existingCampaign, isEditMode]);

  // Update channel when URL param changes
  useEffect(() => {
    if (channelFromUrl && channelFromUrl !== formData.channel) {
      setFormData((prev) => ({ ...prev, channel: channelFromUrl }));
      // Auto-advance to step 2 if channel is pre-selected
      if (currentStep === 1) {
        setCurrentStep(2);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelFromUrl]);

  // Load email template data when fetched from backend
  useEffect(() => {
    if (templateData && !isEditMode) {
      console.log('✅ Template loaded from backend:', templateData.name);
      console.log('📦 Blocks:', templateData.blocks?.length);
      
      setFormData((prev) => ({
        ...prev,
        subject: templateData.subject || prev.subject,
        emailBlocks: templateData.blocks || prev.emailBlocks,
        channel: 'EMAIL', // Templates are always email for now
      }));
      
      // Go to step 2 (content editor)
      setCurrentStep(2);
      
      toast({
        title: 'Template loaded!',
        description: 'You can customize this template before sending',
      });
    }
  }, [templateData, isEditMode, toast]);

  // Load WhatsApp template data when fetched from backend
  useEffect(() => {
    if (waTemplateData && !isEditMode && channelFromUrl === 'WHATSAPP') {
      console.log('✅ WhatsApp template loaded:', waTemplateData.name);
      
      setFormData((prev) => ({
        ...prev,
        waTemplate: waTemplateData,
        waTemplateVariables: {}, // Initialize empty variables
      }));
      
      // Go to step 2 (content editor)
      setCurrentStep(2);
      
      toast({
        title: 'Template loaded!',
        description: 'Please fill in the template variables',
      });
    }
  }, [waTemplateData, isEditMode, channelFromUrl, toast]);

  // Initialize email blocks when switching to EMAIL channel
  useEffect(() => {
    if (formData.channel === 'EMAIL' && formData.emailBlocks.length === 0 && currentStep >= 2) {
      // Initialize with a default text block
      const defaultBlock: EmailBlock = {
        id: Date.now().toString(),
        type: 'text',
        content: {
          text: '',
          align: 'left',
          padding: '20px',
        },
      };
      setFormData((prev) => ({ ...prev, emailBlocks: [defaultBlock] }));
    }
  }, [formData.channel, currentStep, formData.emailBlocks.length]);

  // Fetch contacts for audience selection
  const { data: contactsData } = useQuery<ContactsResponse>({
    queryKey: ['contacts', workspace?.id],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        limit: '1000',
      });
      return api.get(`/contacts?${params}`);
    },
    enabled: !!workspace?.id && currentStep === 3,
  });

  const contacts = contactsData?.data || [];

  // Fetch segments for audience selection
  const { data: segmentsResponse } = useQuery<SegmentsResponse>({
    queryKey: ['segments', workspace?.id],
    queryFn: async () => {
      return api.get(`/segments?workspaceId=${workspace?.id}&limit=1000`);
    },
    enabled: !!workspace?.id && currentStep === 3,
  });

  const segments = segmentsResponse?.data || [];

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditMode) {
        // Update existing campaign
        return api.put(`/campaigns/${editCampaignId}?workspaceId=${workspace?.id}`, data);
      } else {
        // Create new campaign
        return api.post(`/campaigns?workspaceId=${workspace?.id}`, data);
      }
    },
    onSuccess: async (campaign: any) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      
      if (isEditMode) {
        toast({
          title: 'Campaign updated!',
          description: 'Your campaign has been updated successfully',
        });
        router.push(`/campaigns/${editCampaignId}`);
        return;
      }
      
      // If "Send Now" is selected, trigger the send endpoint
      if (formData.sendNow) {
        try {
          await api.post(`/campaigns/${campaign.id}/send?workspaceId=${workspace?.id}`);
          toast({
            title: 'Campaign sent!',
            description: 'Your campaign is being sent to recipients',
          });
        } catch (error: any) {
          toast({
            title: 'Campaign created',
            description: 'Campaign created but failed to send. You can send it manually from the campaigns list.',
            variant: 'destructive',
          });
        }
      } else {
        toast({
          title: 'Campaign created!',
          description: 'Your campaign has been scheduled successfully',
        });
      }
      router.push('/campaigns');
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create campaign',
        description: error.message || 'Please check your input',
        variant: 'destructive',
      });
    },
  });

  // Function to handle sending test emails
  const handleSendTest = async (emails: string[]): Promise<{
    success: boolean;
    results: Array<{ email: string; status: string; error?: string }>;
  }> => {
    // Use existing campaign ID if editing, otherwise use 'test' as placeholder
    const campaignId = editCampaignId || 'test';

    // Now send the test email with current content
    // (Uses shared @viziqo/shared package for HTML generation - DRY principle)
    try {
      const response = await api.post(`/campaigns/${campaignId}/send-test?workspaceId=${workspace?.id}`, {
        recipients: emails,
        subject: formData.subject, // Send current subject
        content: {
          html: generateEmailHtml(formData.emailBlocks), // Send current HTML
          blocks: formData.emailBlocks, // Send current blocks
        },
      }) as {
        success: boolean;
        message: string;
        results: Array<{ email: string; status: string; error?: string }>;
      };

      toast({
        title: response.success ? 'Test sent!' : 'Test partially sent',
        description: response.message,
        variant: response.success ? 'default' : 'destructive',
      });

      return response;
    } catch (error: any) {
      toast({
        title: 'Failed to send test',
        description: error.message || 'An error occurred',
        variant: 'destructive',
      });

      return {
        success: false,
        results: [{ email: 'Error', status: 'failed', error: error.message }],
      };
    }
  };

  // Function to validate email content before sending
  const handleValidateEmail = async () => {
    setIsValidating(true);
    setValidationResults(null);

    try {
      const response = await api.post(`/campaigns/validate-email`, {
        subject: formData.subject,
        content: {
          html: generateEmailHtml(formData.emailBlocks),
          blocks: formData.emailBlocks,
        },
        senderName: formData.name, // Use campaign name as sender name for now
        senderEmail: undefined, // Will be filled by backend
      }) as {
        isValid: boolean;
        hasWarnings: boolean;
        issues: ValidationIssue[];
        checkedAt: string;
      };

      setValidationResults(response.issues);

      if (response.isValid && !response.hasWarnings) {
        toast({
          title: '✅ Validation passed!',
          description: 'Your email looks good and is ready to send.',
        });
      } else if (!response.isValid) {
        toast({
          title: '❌ Validation failed',
          description: `Found ${response.issues.filter((i) => i.severity === 'error').length} error(s). Please fix them before sending.`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: '⚠️ Warnings found',
          description: 'Your email has some warnings. Review them before sending.',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Validation failed',
        description: error.message || 'Could not validate email',
        variant: 'destructive',
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleNext = () => {
    if (currentStep === 1 && !formData.channel) {
      toast({
        title: 'Select a channel',
        description: 'Please choose a channel to continue',
        variant: 'destructive',
      });
      return;
    }
    if (currentStep === 2) {
      if (!formData.name) {
        toast({
          title: 'Complete the form',
          description: 'Please enter campaign name',
          variant: 'destructive',
        });
        return;
      }
      if (formData.channel === 'EMAIL' && formData.emailBlocks.length === 0) {
        toast({
          title: 'Complete the form',
          description: 'Please add at least one block to your email',
          variant: 'destructive',
        });
        return;
      }
      if (formData.channel === 'SMS' && !formData.content) {
        toast({
          title: 'Complete the form',
          description: 'Please enter message content',
          variant: 'destructive',
        });
        return;
      }
      if (formData.channel === 'WHATSAPP') {
        // Don't block/redirect while provider config is still loading
        if (!waProviderConfigLoaded) {
          toast({
            title: 'Checking WhatsApp connection…',
            description: 'Please wait a moment and try again.',
          });
          return;
        }
        const isConnected = isWaConnected;

        if (!isConnected && isTrial) {
          // If user has not verified any sandbox recipient phone, block and route to verification
          if (!waSandboxLoaded) {
            toast({
              title: 'Checking WhatsApp sandbox…',
              description: 'Please wait a moment and try again.',
            });
            return;
          }

          const verifiedPhones = waSandboxStatus?.verifiedPhones || [];
          if (verifiedPhones.length === 0) {
            toast({
              title: 'Verify your phone for WhatsApp Sandbox',
              description: 'In trial mode, WhatsApp test messages can only be sent to OTP-verified phone numbers. Go to Settings → Integrations → WhatsApp Sandbox (Trial).',
              variant: 'destructive',
            });
            setShowWhatsAppSetup(true);
            return;
          }
        }

        if (!isConnected && !isTrial) {
          setShowWhatsAppSetup(true);
          return;
        }

        if (!formData.waTemplate) {
          toast({
            title: 'Select a template',
            description: 'Please select a WhatsApp template',
            variant: 'destructive',
          });
          return;
        }
        // Validate that all required variables are filled
        if (formData.waTemplate.variables && typeof formData.waTemplate.variables === 'object') {
          const varKeys = Object.keys(formData.waTemplate.variables);
          const missingVars = varKeys.filter(key => !formData.waTemplateVariables[key]?.trim());
          if (missingVars.length > 0) {
            toast({
              title: 'Fill in all variables',
              description: `Please fill in variables: ${missingVars.join(', ')}`,
              variant: 'destructive',
            });
            return;
          }
        }
      }
    }
    if (currentStep === 3) {
      if (formData.audienceType === 'contacts' && formData.contactIds.length === 0) {
        toast({
          title: 'Select contacts',
          description: 'Please select at least one contact',
          variant: 'destructive',
        });
        return;
      }
      if (formData.audienceType === 'segment' && !formData.segmentId) {
        toast({
          title: 'Select segment',
          description: 'Please select a segment',
          variant: 'destructive',
        });
        return;
      }
    }
    setCurrentStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = () => {
    if (formData.channel === 'WHATSAPP') {
      if (!waProviderConfigLoaded) {
        toast({
          title: 'Checking WhatsApp connection…',
          description: 'Please wait a moment and try again.',
        });
        return;
      }

      const isConnected =
        isWaConnected;

      if (!isConnected && !isTrial) {
        setShowWhatsAppSetup(true);
        return;
      }

      if (!isConnected && isTrial) {
        if (!waSandboxLoaded) {
          toast({
            title: 'Checking WhatsApp sandbox…',
            description: 'Please wait a moment and try again.',
          });
          return;
        }

        const verifiedPhones = waSandboxStatus?.verifiedPhones || [];
        if (verifiedPhones.length === 0) {
          toast({
            title: 'Verify your phone for WhatsApp Sandbox',
            description: 'In trial mode, WhatsApp test messages can only be sent to OTP-verified phone numbers. Go to Settings → Integrations → WhatsApp Sandbox (Trial).',
            variant: 'destructive',
          });
          setShowWhatsAppSetup(true);
          return;
        }

        // If audience is explicit contacts, ensure at least one selected contact matches a verified phone
        if (formData.audienceType === 'contacts') {
          const selectedIds = new Set(formData.contactIds);
          const selected = (contacts || []).filter((c: any) => selectedIds.has(c.id));
          const verifiedDigits = new Set(verifiedPhones.map((p) => String(p).replace(/\D/g, '')));
          const eligible = selected.filter((c: any) => {
            const digits = String(c.phone || '').replace(/\D/g, '');
            return digits && verifiedDigits.has(digits);
          });

          if (selected.length > 0 && eligible.length === 0) {
            toast({
              title: 'No eligible recipients (Sandbox)',
              description: 'In trial sandbox mode, messages will only go to your verified phone number(s). Select that contact or verify another number in Settings → Integrations.',
              variant: 'destructive',
            });
            return;
          }
        }

        toast({
          title: 'Using WhatsApp Sandbox (Trial)',
          description: 'You can send test messages in trial mode. Delivery is restricted to OTP-verified phone numbers from Settings → Integrations.',
        });
      }
    }

    // Uses shared @viziqo/shared package for HTML generation (DRY principle - single source of truth)
    const payload: any = {
      name: formData.name,
      channel: formData.channel,
      content:
        formData.channel === 'EMAIL'
          ? {
              html: generateEmailHtml(formData.emailBlocks), // ✅ HTML in an object
              blocks: formData.emailBlocks, // Also store blocks for future editing
            }
          : formData.channel === 'WHATSAPP' && formData.waTemplate
          ? {
              templateName: formData.waTemplate.name,
              templateId: formData.waTemplate.bspTemplateId,
              variables: formData.waTemplateVariables,
            }
          : {
              text: formData.content,
              html: formData.content,
            },
      ...(formData.channel === 'EMAIL' && { subject: formData.subject }),
      ...(formData.channel === 'WHATSAPP' && formData.waTemplate && {
        templateId: formData.waTemplate.bspTemplateId,
      }),
      ...(formData.contactIds.length > 0 && { contactIds: formData.contactIds }),
      ...(formData.segmentId && { segmentId: formData.segmentId }),
      ...(!formData.sendNow && formData.scheduleAt && {
        scheduleAt: new Date(formData.scheduleAt).toISOString(),
      }),
    };

    createMutation.mutate(payload);
  };

  const toggleContact = (contactId: string) => {
    setFormData((prev) => ({
      ...prev,
      contactIds: prev.contactIds.includes(contactId)
        ? prev.contactIds.filter((id) => id !== contactId)
        : [...prev.contactIds, contactId],
    }));
  };

  return (
    <>
      <WhatsAppSetupModal
        open={showWhatsAppSetup}
        onOpenChange={setShowWhatsAppSetup}
        isTrial={!!isTrial}
      />
      <Header
        title={isEditMode ? 'Edit Campaign' : 'Create Campaign'}
        description={isEditMode ? 'Update your marketing campaign' : 'Build and send your marketing campaign'}
      />

      <div className="p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Progress Steps */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                {steps.map((step, index) => (
                  <div key={step.id} className="flex items-center flex-1">
                    <div className="flex flex-col items-center flex-1">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                          currentStep > step.id
                            ? 'bg-primary text-primary-foreground'
                            : currentStep === step.id
                            ? 'bg-primary text-primary-foreground ring-4 ring-primary/20'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {currentStep > step.id ? (
                          <Check className="w-5 h-5" />
                        ) : (
                          step.id
                        )}
                      </div>
                      <div className="mt-2 text-center">
                        <div
                          className={`text-sm font-medium ${
                            currentStep >= step.id ? 'text-foreground' : 'text-muted-foreground'
                          }`}
                        >
                          {step.title}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {step.description}
                        </div>
                      </div>
                    </div>
                    {index < steps.length - 1 && (
                      <div
                        className={`h-1 flex-1 mx-2 rounded ${
                          currentStep > step.id ? 'bg-primary' : 'bg-muted'
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Step 1: Channel Selection */}
          {currentStep === 1 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle>Choose Your Channel</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {channels.map((channel) => {
                      const Icon = channel.icon;
                      const isSelected = formData.channel === channel.value;
                      return (
                        <button
                          key={channel.value}
                          onClick={() => setFormData((prev) => ({ ...prev, channel: channel.value }))}
                          className={`p-6 rounded-xl border-2 transition-all text-left ${
                            isSelected
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:border-primary/50'
                          }`}
                        >
                          <Icon className={`w-8 h-8 mb-3 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                          <div className="font-semibold mb-1">{channel.label}</div>
                          <div className="text-sm text-muted-foreground">{channel.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 2: Content */}
          {currentStep === 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle>Campaign Content</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">
                      Campaign Name *
                    </label>
                    <Input
                      placeholder="Summer Sale 2025"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, name: e.target.value }))
                      }
                    />
                  </div>

                  {formData.channel === 'EMAIL' && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">
                        Subject Line *
                      </label>
                      <Input
                        placeholder="Get 50% off on all products!"
                        value={formData.subject}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, subject: e.target.value }))
                        }
                      />
                    </div>
                  )}

                  {formData.channel === 'EMAIL' && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-sm font-medium block">
                          Email Content *
                        </label>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setIsTestEmailModalOpen(true)}
                          disabled={!formData.subject || formData.emailBlocks.length === 0}
                        >
                          <TestTube className="h-4 w-4 mr-2" />
                          Send Test Email
                        </Button>
                      </div>
                      <div className="border rounded-xl overflow-hidden bg-background" style={{ height: '700px' }}>
                        <EmailBuilder
                          value={formData.emailBlocks.length > 0 ? formData.emailBlocks : []}
                          onChange={(blocks) =>
                            setFormData((prev) => ({ ...prev, emailBlocks: blocks }))
                          }
                          subject={formData.subject}
                          onSaveTemplate={(blocks, subject) => {
                            setFormData((prev) => ({ ...prev, emailBlocks: blocks }));
                            setShowSaveTemplate(true);
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {formData.channel === 'SMS' && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">
                        Message Content *
                      </label>
                      <textarea
                        className="w-full min-h-[200px] rounded-xl border border-input bg-background px-4 py-3 text-sm"
                        placeholder="Write your SMS message here (160 characters recommended)..."
                        value={formData.content}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, content: e.target.value }))
                        }
                      />
                      <div className="mt-2 text-xs text-muted-foreground">
                        {formData.content.length} characters
                        {formData.content.length > 160 && ' (will be split into multiple messages)'}
                      </div>
                    </div>
                  )}

                  {formData.channel === 'WHATSAPP' && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">
                        WhatsApp Template *
                      </label>
                      <WATemplateSelector
                        selectedTemplate={formData.waTemplate}
                        onSelectTemplate={(template) =>
                          setFormData((prev) => ({ ...prev, waTemplate: template }))
                        }
                        onVariablesChange={(variables) =>
                          setFormData((prev) => ({ ...prev, waTemplateVariables: variables }))
                        }
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 3: Audience */}
          {currentStep === 3 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle>Select Audience</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Choose who will receive this campaign
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {/* Audience Type Selection */}
                    <div className="flex gap-4">
                      <button
                        onClick={() => setFormData((prev) => ({ ...prev, audienceType: 'contacts', segmentId: '' }))}
                        className={`flex-1 p-4 rounded-lg border-2 transition-all ${
                          formData.audienceType === 'contacts'
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:border-primary/50'
                        }`}
                      >
                        <div className="font-semibold mb-1">Select Contacts</div>
                        <div className="text-sm text-muted-foreground">
                          Choose individual contacts
                        </div>
                      </button>
                      <button
                        onClick={() => setFormData((prev) => ({ ...prev, audienceType: 'segment', contactIds: [] }))}
                        className={`flex-1 p-4 rounded-lg border-2 transition-all ${
                          formData.audienceType === 'segment'
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:border-primary/50'
                        }`}
                      >
                        <div className="font-semibold mb-1">Use Segment</div>
                        <div className="text-sm text-muted-foreground">
                          Target a saved segment
                        </div>
                      </button>
                    </div>

                    {/* Contacts Selection */}
                    {formData.audienceType === 'contacts' && (
                      <div>
                        <label className="text-sm font-medium mb-2 block">
                          Select Contacts
                        </label>
                        <div className="border border-input rounded-xl p-4 max-h-[400px] overflow-y-auto">
                          {contacts.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                              No contacts available. Import contacts first.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {contacts.map((contact: any) => (
                                <label
                                  key={contact.id}
                                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.contactIds.includes(contact.id)}
                                    onChange={() => toggleContact(contact.id)}
                                    className="rounded"
                                  />
                                  <div className="flex-1">
                                    <div className="font-medium">
                                      {contact.firstName || contact.lastName
                                        ? `${contact.firstName || ''} ${contact.lastName || ''}`.trim()
                                        : 'No name'}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      {contact.email || contact.phone || 'No contact info'}
                                    </div>
                                  </div>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="mt-2 text-sm text-muted-foreground">
                          {formData.contactIds.length} contact(s) selected
                        </div>
                      </div>
                    )}

                    {/* Segment Selection */}
                    {formData.audienceType === 'segment' && (
                      <div>
                        <label className="text-sm font-medium mb-2 block">
                          Select Segment
                        </label>
                        {segments.length === 0 ? (
                          <div className="border border-dashed rounded-xl p-8 text-center">
                            <p className="text-muted-foreground mb-4">
                              No segments available. Create a segment first.
                            </p>
                            <Button
                              variant="outline"
                              onClick={() => router.push('/segments')}
                            >
                              Create Segment
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {segments.map((segment: any) => (
                              <label
                                key={segment.id}
                                className={`flex items-center gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                                  formData.segmentId === segment.id
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border hover:border-primary/50'
                                }`}
                              >
                                <input
                                  type="radio"
                                  checked={formData.segmentId === segment.id}
                                  onChange={() => setFormData((prev) => ({ ...prev, segmentId: segment.id }))}
                                  className="rounded-full"
                                />
                                <div className="flex-1">
                                  <div className="font-medium">{segment.name}</div>
                                  {segment.description && (
                                    <div className="text-sm text-muted-foreground mt-1">
                                      {segment.description}
                                    </div>
                                  )}
                                  <div className="flex items-center gap-2 mt-2">
                                    <Badge variant="secondary">
                                      {segment.cachedCount || 0} contacts
                                    </Badge>
                                    {segment.isDynamic && (
                                      <Badge variant="outline">Dynamic</Badge>
                                    )}
                                  </div>
                                </div>
                              </label>
                            ))}
                          </div>
                        )}
                        {formData.segmentId && (
                          <div className="mt-2 text-sm text-muted-foreground">
                            {segments.find((s: any) => s.id === formData.segmentId)?.cachedCount || 0} contact(s) in this segment
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 4: Schedule */}
          {currentStep === 4 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle>Schedule Campaign</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={formData.sendNow}
                        onChange={() => setFormData((prev) => ({ ...prev, sendNow: true }))}
                      />
                      <span className="font-medium">Send Now</span>
                    </label>
                    <p className="text-sm text-muted-foreground ml-6 mt-1">
                      Campaign will be sent immediately after creation
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={!formData.sendNow}
                        onChange={() => setFormData((prev) => ({ ...prev, sendNow: false }))}
                      />
                      <span className="font-medium">Schedule for Later</span>
                    </label>
                    {!formData.sendNow && (
                      <div className="ml-6 mt-2">
                        <Input
                          type="datetime-local"
                          value={formData.scheduleAt}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, scheduleAt: e.target.value }))
                          }
                        />
                      </div>
                    )}
                  </div>

                  {/* Email Validation */}
                  {formData.channel === 'EMAIL' && (
                    <div className="mt-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium">Email Validation</h4>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            Check your email for errors before sending
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleValidateEmail}
                          disabled={isValidating}
                        >
                          {isValidating ? 'Validating...' : 'Validate Email'}
                        </Button>
                      </div>

                      {/* Validation Results */}
                      {validationResults !== null && (
                        <ValidationResults issues={validationResults} />
                      )}
                    </div>
                  )}

                  {/* Summary */}
                  <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
                    <div className="font-medium mb-3">Campaign Summary</div>
                    <div className="text-sm">
                      <strong>Channel:</strong> {formData.channel}
                    </div>
                    <div className="text-sm">
                      <strong>Name:</strong> {formData.name}
                    </div>
                    <div className="text-sm">
                      <strong>Audience:</strong>{' '}
                      {formData.audienceType === 'contacts'
                        ? `${formData.contactIds.length} selected contacts`
                        : segments.find((s: any) => s.id === formData.segmentId)?.name || 'Segment'}
                    </div>
                    <div className="text-sm">
                      <strong>Recipients:</strong>{' '}
                      {formData.audienceType === 'contacts'
                        ? formData.contactIds.length
                        : segments.find((s: any) => s.id === formData.segmentId)?.cachedCount || 0}{' '}
                      contact(s)
                    </div>
                    <div className="text-sm">
                      <strong>Send:</strong> {formData.sendNow ? 'Immediately' : 'Scheduled'}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => {
                // In edit mode, minimum step is 2 (skip channel selection)
                const minStep = isEditMode ? 2 : 1;
                if (currentStep > minStep) {
                  setCurrentStep(currentStep - 1);
                } else {
                  router.push(isEditMode ? `/campaigns/${editCampaignId}` : '/campaigns');
                }
              }}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {currentStep === 1 ? 'Cancel' : 'Back'}
            </Button>

            {currentStep < 4 ? (
              <Button variant="gradient" onClick={handleNext}>
                Next
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <div className="flex flex-col items-end gap-2">
                {/* Show validation warning if there are errors */}
                {validationResults && validationResults.some((i) => i.severity === 'error') && (
                  <p className="text-sm text-red-600 font-medium">
                    ❌ Please fix validation errors before sending
                  </p>
                )}
                
                <Button
                  variant="gradient"
                  onClick={handleSubmit}
                  disabled={
                    createMutation.isPending || 
                    (validationResults !== null && validationResults.some((i) => i.severity === 'error'))
                  }
                >
                  {createMutation.isPending ? (
                    'Creating...'
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      {isEditMode ? 'Update Campaign' : 'Create Campaign'}
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Send Test Email Modal */}
      <SendTestEmailModal
        isOpen={isTestEmailModalOpen}
        onClose={() => setIsTestEmailModalOpen(false)}
        onSend={handleSendTest}
      />

      {/* Save Template Dialog */}
      <SaveTemplateDialog
        open={showSaveTemplate}
        onOpenChange={setShowSaveTemplate}
        blocks={formData.emailBlocks}
        subject={formData.subject}
      />
    </>
  );
}

export default function NewCampaignPage() {
  return (
    <PageSuspense loadingMessage="Loading campaign editor...">
      <NewCampaignPageContent />
    </PageSuspense>
  );
}

