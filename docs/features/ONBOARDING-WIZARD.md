# 🎯 Onboarding Wizard - Implementation Guide

## Overview

The Onboarding Wizard is a guided experience for new users to help them get started with VIZIQO. It walks users through essential setup steps and introduces key features.

---

## ✅ What's Implemented

### 1. **Onboarding Context & State Management**
- **Location:** `apps/web/src/contexts/onboarding-context.tsx`
- **Features:**
  - Tracks onboarding progress in localStorage (per workspace)
  - Detects new users (created in last 7 days)
  - Manages step completion and skipping
  - Calculates progress percentage

### 2. **Main Onboarding Wizard**
- **Location:** `apps/web/src/components/onboarding/onboarding-wizard.tsx`
- **Features:**
  - Multi-step wizard with progress bar
  - Smooth animations between steps
  - Skip functionality
  - Auto-saves progress

### 3. **First Campaign Wizard**
- **Location:** `apps/web/src/components/onboarding/first-campaign-wizard.tsx`
- **Features:**
  - Channel selection (Email, SMS, WhatsApp)
  - Campaign name input
  - Email subject input (for email campaigns)
  - Direct navigation to campaign creation with pre-filled data

### 4. **Quick Start Checklist**
- **Location:** `apps/web/src/components/onboarding/quick-start-checklist.tsx`
- **Features:**
  - Visual checklist of onboarding tasks
  - Clickable items that navigate to relevant pages
  - Completion tracking

### 5. **Product Tour**
- **Location:** `apps/web/src/components/onboarding/product-tour.tsx`
- **Features:**
  - Overview of key features (Campaigns, Contacts, Automation, etc.)
  - Quick navigation to feature pages
  - Visual cards with icons

### 6. **Success Metrics Dashboard**
- **Location:** `apps/web/src/components/onboarding/success-metrics.tsx`
- **Features:**
  - Displays onboarding progress
  - Shows key metrics (contacts, campaigns, automations)
  - Visual progress indicators

---

## 🎨 Onboarding Steps

The wizard includes 5 steps:

1. **Welcome** - Introduction and overview
2. **First Campaign** - Guided campaign creation
3. **Import Contacts** - Contact import guidance
4. **Setup Automation** - Automation setup guidance
5. **Explore Features** - Product tour

---

## 🔧 Integration

### Dashboard Layout
The onboarding wizard is integrated into the dashboard layout:
- **File:** `apps/web/src/app/(dashboard)/layout.tsx`
- Automatically shows for new users
- Uses `OnboardingProvider` to manage state

### How It Works

1. **User Detection:**
   - Checks if user was created in last 7 days
   - Checks localStorage for existing onboarding state
   - Starts onboarding if user is new and no state exists

2. **State Persistence:**
   - Saves progress to localStorage per workspace
   - Key format: `onboarding-{workspaceId}`
   - Persists across page refreshes

3. **Step Completion:**
   - Steps can be marked as completed
   - Progress is calculated based on required steps
   - Users can skip optional steps

---

## 📱 User Experience

### For New Users:
1. On first dashboard visit, onboarding wizard appears
2. User goes through guided steps
3. Can skip steps or complete them
4. Progress is saved automatically
5. Can finish early or complete all steps

### For Returning Users:
- Onboarding doesn't show again (unless reset)
- Quick start checklist available on dashboard
- Can manually restart onboarding from settings (future)

---

## 🚀 Usage

### Starting Onboarding Manually

```typescript
import { useOnboarding } from '@/contexts/onboarding-context';

function MyComponent() {
  const { startOnboarding } = useOnboarding();
  
  return (
    <Button onClick={startOnboarding}>
      Start Onboarding
    </Button>
  );
}
```

### Checking Onboarding Status

```typescript
import { useOnboarding } from '@/contexts/onboarding-context';

function MyComponent() {
  const { state, isStepCompleted, getProgress } = useOnboarding();
  
  const progress = getProgress();
  const isFirstCampaignDone = isStepCompleted('first-campaign');
}
```

### Completing Steps Programmatically

```typescript
import { useOnboarding } from '@/contexts/onboarding-context';

function MyComponent() {
  const { completeStep } = useOnboarding();
  
  // When user creates their first campaign
  useEffect(() => {
    if (campaignCreated) {
      completeStep('first-campaign');
    }
  }, [campaignCreated]);
}
```

---

## 🎯 Next Steps (Future Enhancements)

1. **Welcome Email Series**
   - Create automation template for welcome emails
   - Trigger automatically after onboarding completion
   - Include tips and best practices

2. **Onboarding Analytics**
   - Track completion rates
   - Identify drop-off points
   - A/B test different flows

3. **Personalized Onboarding**
   - Different flows for different user types
   - Industry-specific guidance
   - Role-based recommendations

4. **In-App Tooltips**
   - Contextual help on first use
   - Feature discovery prompts
   - Interactive tutorials

5. **Onboarding Settings**
   - Allow users to restart onboarding
   - Customize checklist items
   - Hide/show specific steps

---

## 📝 Configuration

### Customizing Steps

Edit `apps/web/src/contexts/onboarding-context.tsx`:

```typescript
const defaultSteps: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to VIZIQO',
    description: 'Let\'s get you started',
    completed: false,
    required: true, // Required steps count toward progress
  },
  // Add more steps...
];
```

### Changing New User Detection

Modify the detection logic in `OnboardingProvider`:

```typescript
// Current: Users created in last 7 days
const isNewUser = user?.createdAt 
  ? new Date(user.createdAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000
  : true;

// Alternative: Check if user has no campaigns
// const isNewUser = campaignStats?.totalCampaigns === 0;
```

---

## 🐛 Troubleshooting

### Onboarding Not Showing

1. **Check user creation date:**
   - Onboarding only shows for users created in last 7 days
   - Or if no saved onboarding state exists

2. **Check localStorage:**
   - Look for key: `onboarding-{workspaceId}`
   - If exists, onboarding won't show again

3. **Reset onboarding:**
   ```typescript
   const { resetOnboarding } = useOnboarding();
   resetOnboarding(); // Restarts onboarding
   ```

### Steps Not Completing

1. **Check step IDs:**
   - Step IDs must match exactly
   - Case-sensitive

2. **Check completion logic:**
   - Ensure `completeStep()` is called
   - Verify step ID exists in defaultSteps

---

## 📚 Related Files

- `apps/web/src/contexts/onboarding-context.tsx` - State management
- `apps/web/src/components/onboarding/onboarding-wizard.tsx` - Main wizard
- `apps/web/src/components/onboarding/first-campaign-wizard.tsx` - Campaign wizard
- `apps/web/src/components/onboarding/quick-start-checklist.tsx` - Checklist
- `apps/web/src/components/onboarding/product-tour.tsx` - Product tour
- `apps/web/src/components/onboarding/success-metrics.tsx` - Metrics dashboard
- `apps/web/src/app/(dashboard)/layout.tsx` - Integration point

---

**Last Updated:** December 2024
**Status:** ✅ Complete (Core Features)
**Next:** Welcome Email Series Automation
