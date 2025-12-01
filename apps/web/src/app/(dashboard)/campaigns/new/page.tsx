'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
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
import { EmailBuilderV2 as EmailBuilder, EmailBlock } from '@/components/email-builder/email-builder-v2';

interface WizardStep {
  id: number;
  title: string;
  description: string;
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

export default function NewCampaignPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get channel from URL query params
  const channelFromUrl = searchParams.get('channel') || '';

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    channel: channelFromUrl,
    name: '',
    subject: '',
    content: '',
    emailBlocks: [] as EmailBlock[],
    contactIds: [] as string[],
    segmentId: '',
    scheduleAt: '',
    sendNow: true,
  });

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
  const { data: contactsData } = useQuery({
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

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return api.post(`/campaigns?workspaceId=${workspace?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      toast({
        title: 'Campaign created!',
        description: 'Your campaign has been created successfully',
      });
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
      if (formData.channel !== 'EMAIL' && !formData.content) {
        toast({
          title: 'Complete the form',
          description: 'Please enter message content',
          variant: 'destructive',
        });
        return;
      }
    }
    if (currentStep === 3 && formData.contactIds.length === 0 && !formData.segmentId) {
      toast({
        title: 'Select audience',
        description: 'Please select at least one contact or segment',
        variant: 'destructive',
      });
      return;
    }
    setCurrentStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = () => {
    const payload: any = {
      name: formData.name,
      channel: formData.channel,
      content:
        formData.channel === 'EMAIL'
          ? { blocks: formData.emailBlocks }
          : {
              text: formData.content,
              html: formData.content,
            },
      ...(formData.channel === 'EMAIL' && { subject: formData.subject }),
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
      <Header
        title="Create Campaign"
        description="Build and send your marketing campaign"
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
                      <label className="text-sm font-medium mb-2 block">
                        Email Content *
                      </label>
                      <div className="border rounded-xl overflow-hidden" style={{ height: '800px' }}>
                        <EmailBuilder
                          value={formData.emailBlocks.length > 0 ? formData.emailBlocks : undefined}
                          onChange={(blocks) =>
                            setFormData((prev) => ({ ...prev, emailBlocks: blocks }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {formData.channel !== 'EMAIL' && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">
                        Message Content *
                      </label>
                      <textarea
                        className="w-full min-h-[200px] rounded-xl border border-input bg-background px-4 py-3 text-sm"
                        placeholder={
                          formData.channel === 'SMS'
                            ? 'Write your SMS message here (160 characters recommended)...'
                            : 'Write your WhatsApp message here...'
                        }
                        value={formData.content}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, content: e.target.value }))
                        }
                      />
                      {formData.channel === 'SMS' && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          {formData.content.length} characters
                          {formData.content.length > 160 && ' (will be split into multiple messages)'}
                        </div>
                      )}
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
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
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
                      <strong>Recipients:</strong> {formData.contactIds.length} contact(s)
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
                if (currentStep > 1) {
                  setCurrentStep(currentStep - 1);
                } else {
                  router.push('/campaigns');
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
              <Button
                variant="gradient"
                onClick={handleSubmit}
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? (
                  'Creating...'
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    Create Campaign
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

