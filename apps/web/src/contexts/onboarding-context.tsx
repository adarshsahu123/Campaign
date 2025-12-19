'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  required: boolean;
}

interface OnboardingState {
  isOnboarding: boolean;
  currentStep: number;
  steps: OnboardingStep[];
  completedSteps: string[];
  skippedSteps: string[];
}

interface OnboardingContextType {
  state: OnboardingState;
  startOnboarding: () => void;
  completeStep: (stepId: string) => void;
  skipStep: (stepId: string) => void;
  nextStep: () => void;
  previousStep: () => void;
  finishOnboarding: () => void;
  resetOnboarding: () => void;
  isStepCompleted: (stepId: string) => boolean;
  getProgress: () => number;
}

const defaultSteps: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to VIZIQO',
    description: 'Let\'s get you started with your first campaign',
    completed: false,
    required: true,
  },
  {
    id: 'first-campaign',
    title: 'Create Your First Campaign',
    description: 'Send your first email campaign to your contacts',
    completed: false,
    required: true,
  },
  {
    id: 'import-contacts',
    title: 'Import Contacts',
    description: 'Add your contacts to start sending campaigns',
    completed: false,
    required: false,
  },
  {
    id: 'setup-automation',
    title: 'Set Up Automation',
    description: 'Create automated workflows to engage your contacts',
    completed: false,
    required: false,
  },
  {
    id: 'explore-features',
    title: 'Explore Features',
    description: 'Take a quick tour of key features',
    completed: false,
    required: false,
  },
];

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user, workspace } = useAuthStore();
  const workspaceId = workspace?.id;

  // Fetch stats to check if user has any activity
  interface CampaignStats {
    totalCampaigns: number;
    totalSent: number;
    totalDelivered: number;
    totalOpened: number;
    totalClicked: number;
  }
  
  interface ContactStats {
    total: number;
    subscribed: number;
    unsubscribed: number;
    withEmail: number;
    withPhone: number;
    withTags: number;
  }

  const { data: campaignStats } = useQuery<CampaignStats | null>({
    queryKey: ['campaigns-stats', workspaceId],
    queryFn: async (): Promise<CampaignStats | null> => {
      if (!workspaceId) return null;
      try {
        return await api.get(`/campaigns/stats?workspaceId=${workspaceId}`);
      } catch (error: any) {
        // Handle 403 errors gracefully - user might not have access to this workspace
        if (error?.response?.status === 403) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[Onboarding] User does not have access to workspace:', workspaceId);
          }
          return null;
        }
        return null;
      }
    },
    enabled: !!workspaceId,
  });

  const { data: contactStats } = useQuery<ContactStats | null>({
    queryKey: ['contacts-stats', workspaceId],
    queryFn: async (): Promise<ContactStats | null> => {
      if (!workspaceId) return null;
      try {
        return await api.get(`/contacts/stats?workspaceId=${workspaceId}`);
      } catch (error: any) {
        // Handle 403 errors gracefully - user might not have access to this workspace
        if (error?.response?.status === 403) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[Onboarding] User does not have access to workspace:', workspaceId);
          }
          return null;
        }
        return null;
      }
    },
    enabled: !!workspaceId,
  });

  const [state, setState] = useState<OnboardingState>(() => {
    if (typeof window === 'undefined') {
      return {
        isOnboarding: false,
        currentStep: 0,
        steps: defaultSteps,
        completedSteps: [],
        skippedSteps: [],
      };
    }

    const storageKey = `onboarding-${workspace?.id || 'default'}`;
    const saved = localStorage.getItem(storageKey);
    
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // If onboarding was completed, don't show it again
        if (parsed.isOnboarding === false) {
          return parsed;
        }
      } catch {
        // If parsing fails, start fresh
      }
    }

    // Default: don't show onboarding until we check stats
    return {
      isOnboarding: false,
      currentStep: 0,
      steps: defaultSteps,
      completedSteps: [],
      skippedSteps: [],
    };
  });

  // Enhanced new user detection: Check stats once loaded
  useEffect(() => {
    if (typeof window === 'undefined' || !workspaceId || !user) return;

    const storageKey = `onboarding-${workspaceId}`;
    const saved = localStorage.getItem(storageKey);
    
    // Check if onboarding was explicitly completed - if so, don't show it again
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.isOnboarding === false) {
          // Onboarding was completed - respect this and don't override
          if (process.env.NODE_ENV === 'development') {
            console.log('[Onboarding] Already completed, skipping detection');
          }
          return; // Don't run detection if already completed
        }
      } catch {
        // Continue to detection
      }
    }
    
    // Wait for stats to load FIRST (undefined = still loading, null = loaded but no data/error)
    if (campaignStats === undefined || contactStats === undefined) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Onboarding] Waiting for stats to load...', { campaignStats, contactStats });
      }
      return; // Still loading
    }

    // Enhanced detection: User is new if:
    // 1. Created in last 7 days (or createdAt not available - assume new), AND
    // 2. Has no campaigns (null/undefined/0 means no campaigns), AND
    // 3. Has no contacts (null/undefined/0 means no contacts)
    
    // If stats are null (API failed/error), treat as "no data" (new user)
    // If stats are 0 or undefined, also treat as new user
    const hasNoCampaigns = campaignStats === null || !campaignStats?.totalCampaigns || campaignStats.totalCampaigns === 0;
    const hasNoContacts = contactStats === null || !contactStats?.total || contactStats.total === 0;

    // Check if user was created recently
    const isNewByDate = user?.createdAt 
      ? new Date(user.createdAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000
      : null; // Unknown - will use activity-based detection

    // User is new if:
    // - Created in last 7 days AND has no activity, OR
    // - Has no activity at all (even if we don't know creation date)
    const isNewUser = (isNewByDate === true && hasNoCampaigns && hasNoContacts) ||
                      (isNewByDate === null && hasNoCampaigns && hasNoContacts);

    if (process.env.NODE_ENV === 'development') {
      console.log('[Onboarding] Detection check:', {
        isNewByDate,
        hasNoCampaigns,
        hasNoContacts,
        isNewUser,
        hasSavedState: !!saved,
        campaignStats,
        contactStats,
        userCreatedAt: user?.createdAt,
      });
    }

    // Check if onboarding was explicitly completed in saved state
    // If completed, don't show it again (even if user is still "new")
    let onboardingCompleted = false;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        onboardingCompleted = parsed.isOnboarding === false;
        if (onboardingCompleted) {
          // Onboarding was completed - respect this decision
          // Only reset if user has significant activity (campaigns or contacts)
          const hasActivity = (campaignStats?.totalCampaigns ?? 0) > 0 || (contactStats?.total ?? 0) > 0;
          if (!hasActivity) {
            // User completed onboarding but still has no activity - keep it completed
            if (process.env.NODE_ENV === 'development') {
              console.log('[Onboarding] Onboarding was completed, respecting user decision');
            }
            return; // Don't show onboarding again
          }
        }
      } catch {
        // Invalid saved state, treat as not completed
      }
    }

    // Show onboarding if user is new and hasn't completed it
    if (isNewUser && !onboardingCompleted) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Onboarding] Starting onboarding for new user');
      }
      setState((prev) => {
        // Only update if not already showing
        if (prev.isOnboarding) {
          return prev;
        }
        return {
          ...prev,
          isOnboarding: true,
        };
      });
    } else if (process.env.NODE_ENV === 'development') {
      console.log('[Onboarding] Not showing onboarding - user is not new or already completed:', {
        isNewByDate,
        hasNoCampaigns,
        hasNoContacts,
        isNewUser,
        onboardingCompleted,
      });
    }
  }, [workspaceId, user, user?.createdAt, campaignStats, contactStats]);

  // Save state to localStorage whenever it changes
  // But only save if we've actually determined onboarding status (not just initial state)
  useEffect(() => {
    if (typeof window !== 'undefined' && workspace?.id) {
      const storageKey = `onboarding-${workspace.id}`;
      // Only save if we have stats loaded (meaning we've done the detection check)
      // This prevents saving initial false state before detection runs
      if (campaignStats !== undefined && contactStats !== undefined) {
        localStorage.setItem(storageKey, JSON.stringify(state));
      }
    }
  }, [state, workspace?.id, campaignStats, contactStats]);

  const startOnboarding = () => {
    setState((prev) => ({
      ...prev,
      isOnboarding: true,
      currentStep: 0,
    }));
  };

  const completeStep = (stepId: string) => {
    setState((prev) => ({
      ...prev,
      steps: prev.steps.map((step) =>
        step.id === stepId ? { ...step, completed: true } : step
      ),
      completedSteps: prev.completedSteps.includes(stepId)
        ? prev.completedSteps
        : [...prev.completedSteps, stepId],
    }));
  };

  const skipStep = (stepId: string) => {
    setState((prev) => ({
      ...prev,
      skippedSteps: prev.skippedSteps.includes(stepId)
        ? prev.skippedSteps
        : [...prev.skippedSteps, stepId],
    }));
  };

  const nextStep = () => {
    setState((prev) => ({
      ...prev,
      currentStep: Math.min(prev.currentStep + 1, prev.steps.length - 1),
    }));
  };

  const previousStep = () => {
    setState((prev) => ({
      ...prev,
      currentStep: Math.max(prev.currentStep - 1, 0),
    }));
  };

  const finishOnboarding = () => {
    setState((prev) => {
      const newState = {
        ...prev,
        isOnboarding: false,
      };
      
      // Immediately save to localStorage to prevent reappearing on refresh
      if (typeof window !== 'undefined' && workspaceId) {
        const storageKey = `onboarding-${workspaceId}`;
        localStorage.setItem(storageKey, JSON.stringify(newState));
      }
      
      return newState;
    });
  };

  const resetOnboarding = () => {
    // Clear localStorage entry
    if (typeof window !== 'undefined' && workspaceId) {
      const storageKey = `onboarding-${workspaceId}`;
      localStorage.removeItem(storageKey);
    }
    
    setState({
      isOnboarding: true,
      currentStep: 0,
      steps: defaultSteps,
      completedSteps: [],
      skippedSteps: [],
    });
  };

  const isStepCompleted = (stepId: string) => {
    return state.completedSteps.includes(stepId);
  };

  const getProgress = () => {
    // Calculate progress based on current step position
    // Progress = (current step index + 1) / total steps * 100
    // This ensures progress updates correctly when navigating with next/previous
    const totalSteps = state.steps.length;
    if (totalSteps === 0) return 0;
    
    // Progress is based on which step you're currently viewing
    // Step 0 (first step) = 20%, Step 1 = 40%, Step 2 = 60%, etc.
    const progress = ((state.currentStep + 1) / totalSteps) * 100;
    
    // Ensure progress is between 0 and 100
    return Math.min(Math.max(progress, 0), 100);
  };

  return (
    <OnboardingContext.Provider
      value={{
        state,
        startOnboarding,
        completeStep,
        skipStep,
        nextStep,
        previousStep,
        finishOnboarding,
        resetOnboarding,
        isStepCompleted,
        getProgress,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (context === undefined) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
