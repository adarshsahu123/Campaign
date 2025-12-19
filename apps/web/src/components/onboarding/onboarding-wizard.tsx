'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, ChevronLeft, Check, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useOnboarding } from '@/contexts/onboarding-context';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { FirstCampaignWizard } from './first-campaign-wizard';
import { QuickStartChecklist } from './quick-start-checklist';
import { ProductTour } from './product-tour';

interface OnboardingWizardProps {
  onComplete?: () => void;
}

export function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const { state, nextStep, previousStep, finishOnboarding, getProgress, completeStep } = useOnboarding();
  const router = useRouter();
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Sync local state with context state
  const currentStepIndex = state.currentStep;

  // Check if welcome automation already exists
  interface Automation {
    id: string;
    name: string;
    [key: string]: any;
  }
  
  const { data: existingAutomations = [] } = useQuery<Automation[]>({
    queryKey: ['automations', workspaceId],
    queryFn: async (): Promise<Automation[]> => {
      if (!workspaceId) return [];
      try {
        const response = await api.get<Automation[]>(`/automations?workspaceId=${workspaceId}`);
        return response || [];
      } catch {
        return [];
      }
    },
    enabled: !!workspaceId,
  });

  // Mutation to create welcome email automation
  const createWelcomeAutomationMutation = useMutation({
    mutationFn: async () => {
      if (!workspaceId) throw new Error('Workspace ID required');
      
      // Check if welcome automation already exists
      const hasWelcomeAutomation = existingAutomations.some(
        (auto) => auto.name === 'Welcome Email Series' || auto.name?.toLowerCase().includes('welcome')
      );
      
      if (hasWelcomeAutomation) {
        return null; // Already exists, skip creation
      }
      
      const welcomeAutomation = {
        name: 'Welcome Email Series',
        description: 'Automatically send a welcome email when a new contact is created',
        triggerType: 'CONTACT_CREATED',
        triggerConfig: {},
        graph: {
          nodes: [
            {
              id: 'trigger-1',
              type: 'trigger',
              position: { x: 250, y: 50 },
              data: {
                label: 'New Contact',
                description: 'Triggered when a contact is created',
                config: { triggerType: 'CONTACT_CREATED' },
              },
            },
            {
              id: 'action-1',
              type: 'action',
              position: { x: 250, y: 200 },
              data: {
                label: 'Send Welcome Email',
                description: 'Send welcome email to new contact',
                config: {
                  actionType: 'SEND_EMAIL',
                  subject: 'Welcome to VIZIQO!',
                  content: `<h1>Welcome {{firstName}}!</h1>
<p>Thank you for joining us. We're excited to have you on board!</p>
<p>Here are some quick tips to get started:</p>
<ul>
  <li>Create your first campaign</li>
  <li>Import your contacts</li>
  <li>Set up automation workflows</li>
</ul>
<p>If you have any questions, feel free to reach out!</p>
<p>Best regards,<br>The VIZIQO Team</p>`,
                },
              },
            },
          ],
          edges: [
            {
              id: 'edge-1',
              source: 'trigger-1',
              target: 'action-1',
            },
          ],
        },
      };

      interface AutomationResponse {
        id: string;
        [key: string]: any;
      }
      
      const response = await api.post<AutomationResponse>('/automations', welcomeAutomation, {
        params: { workspaceId },
      });

      // Auto-publish the welcome automation
      if (response.id) {
        await api.patch(`/automations/${response.id}/status`, {
          status: 'ACTIVE',
        }, {
          params: { workspaceId },
        });
      }

      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automations', workspaceId] });
    },
    onError: (error: any) => {
      // Silent fail - don't show error to user, just log it
      console.error('Failed to create welcome automation:', error);
    },
  });

  const handleNext = () => {
    // Mark current step as completed before moving to next
    // Only mark informational steps (welcome, explore-features) as complete on Next
    // Action steps (first-campaign, import-contacts, setup-automation) should be marked complete via handleStepComplete
    const currentStepId = state.steps[currentStepIndex]?.id;
    const informationalSteps = ['welcome', 'explore-features'];
    
    if (currentStepId && informationalSteps.includes(currentStepId) && !state.completedSteps.includes(currentStepId)) {
      completeStep(currentStepId);
    }
    
    if (currentStepIndex < state.steps.length - 1) {
      nextStep();
    } else {
      handleFinish();
    }
  };

  const handlePrevious = () => {
    if (currentStepIndex > 0) {
      previousStep();
    }
  };

  const handleFinish = async () => {
    // Create welcome email automation if it doesn't exist
    try {
      const result = await createWelcomeAutomationMutation.mutateAsync();
      if (result) {
        toast({
          title: 'Onboarding complete!',
          description: 'Welcome email automation has been set up for you.',
        });
      } else {
        toast({
          title: 'Onboarding complete!',
          description: 'You\'re all set! Start creating campaigns and automations.',
        });
      }
    } catch (error) {
      // Silent fail - automation creation is optional
      toast({
        title: 'Onboarding complete!',
        description: 'You\'re all set! Start creating campaigns and automations.',
      });
    }

    finishOnboarding();
    onComplete?.();
  };

  const handleSkip = () => {
    finishOnboarding();
    onComplete?.();
  };

  const handleStepComplete = (stepId: string) => {
    completeStep(stepId);
    handleNext();
  };

  const currentStep = state.steps[currentStepIndex];
  const progress = getProgress();

  const renderStepContent = () => {
    switch (currentStep.id) {
      case 'welcome':
        return (
          <div className="space-y-6 text-center py-8">
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center">
                <Sparkles className="w-10 h-10 text-white" />
              </div>
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-2">Welcome to VIZIQO!</h2>
              <p className="text-muted-foreground text-lg">
                Let's get you set up in just a few steps
              </p>
            </div>
            <div className="space-y-4 max-w-md mx-auto">
              <div className="flex items-start gap-3 text-left">
                <Check className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">Create your first campaign</p>
                  <p className="text-sm text-muted-foreground">
                    Send emails, SMS, or WhatsApp messages
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-left">
                <Check className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">Import your contacts</p>
                  <p className="text-sm text-muted-foreground">
                    Add contacts from CSV or manually
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-left">
                <Check className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">Set up automation</p>
                  <p className="text-sm text-muted-foreground">
                    Automate your marketing workflows
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 'first-campaign':
        return (
          <FirstCampaignWizard
            onComplete={() => handleStepComplete('first-campaign')}
            onSkip={handleNext}
          />
        );

      case 'import-contacts':
        return (
          <div className="space-y-6 py-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-2">Import Your Contacts</h2>
              <p className="text-muted-foreground">
                Add contacts to start sending campaigns
              </p>
            </div>
            <div className="space-y-4">
              <Button
                onClick={() => {
                  router.push('/contacts/import');
                  handleStepComplete('import-contacts');
                }}
                className="w-full"
                size="lg"
              >
                Import Contacts
              </Button>
              <Button
                onClick={handleNext}
                variant="outline"
                className="w-full"
              >
                Skip for now
              </Button>
            </div>
          </div>
        );

      case 'setup-automation':
        return (
          <div className="space-y-6 py-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-2">Set Up Automation</h2>
              <p className="text-muted-foreground">
                Create automated workflows to engage your contacts
              </p>
            </div>
            <div className="space-y-4">
              <Button
                onClick={() => {
                  router.push('/automation/new');
                  handleStepComplete('setup-automation');
                }}
                className="w-full"
                size="lg"
              >
                Create Automation
              </Button>
              <Button
                onClick={handleNext}
                variant="outline"
                className="w-full"
              >
                Skip for now
              </Button>
            </div>
          </div>
        );

      case 'explore-features':
        return (
          <ProductTour onComplete={() => handleStepComplete('explore-features')} />
        );

      default:
        return (
          <div className="py-8 text-center">
            <p className="text-muted-foreground">Step content coming soon...</p>
          </div>
        );
    }
  };

  if (!state.isOnboarding) {
    return null;
  }

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
      onClick={(e) => {
        // Close on backdrop click (but not on card click)
        if (e.target === e.currentTarget) {
          handleSkip();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-2xl mx-4"
        onClick={(e) => {
          // Prevent clicks inside card from closing
          e.stopPropagation();
        }}
      >
        <Card className="relative">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <CardTitle className="text-xl">{currentStep.title}</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {currentStep.description}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSkip}
                className="shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                <span>Step {currentStepIndex + 1} of {state.steps.length}</span>
                <span>{Math.round(progress)}% Complete</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          </CardHeader>
          <CardContent>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStepIndex}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                {renderStepContent()}
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between mt-8 pt-6 border-t">
              <Button
                variant="outline"
                onClick={handlePrevious}
                disabled={currentStepIndex === 0}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={handleSkip}>
                  Skip
                </Button>
                {currentStepIndex === state.steps.length - 1 ? (
                  <Button onClick={handleFinish}>
                    Finish
                    <Check className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button onClick={handleNext}>
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
