// ===========================================
// Feature Flags Configuration
// All features can be toggled per plan/tenant
// ===========================================

import type { FeatureFlag, PlanTier } from './types';

export const featureFlags: FeatureFlag[] = [
  // Channels
  {
    key: 'channel.email',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Email campaign capabilities',
  },
  {
    key: 'channel.sms',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'SMS campaign capabilities with DLT compliance',
  },
  {
    key: 'channel.whatsapp',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'WhatsApp Business messaging',
  },

  // Campaigns
  {
    key: 'campaigns.email_builder',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Drag-and-drop email builder',
  },
  {
    key: 'campaigns.ab_testing',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'A/B testing for campaigns',
  },
  {
    key: 'campaigns.smart_send',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'AI-powered send time optimization',
  },

  // Automation
  {
    key: 'automation.basic',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Basic automation workflows',
  },
  {
    key: 'automation.advanced',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Advanced automation with branching',
  },
  {
    key: 'automation.ai_builder',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'AI-powered automation builder',
  },

  // Contacts
  {
    key: 'contacts.import',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Contact import from CSV/Excel',
  },
  {
    key: 'contacts.segments',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Contact segmentation',
  },
  {
    key: 'contacts.advanced_segments',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Advanced segmentation with behavioral data',
  },

  // Inbox
  {
    key: 'inbox.whatsapp',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'WhatsApp inbox for two-way messaging',
  },
  {
    key: 'inbox.assignment',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'Assign conversations to team members',
  },

  // Forms
  {
    key: 'forms.basic',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Basic form builder',
  },
  {
    key: 'forms.landing_pages',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Landing page builder',
  },

  // Analytics
  {
    key: 'analytics.basic',
    enabled: true,
    plans: ['trial', 'starter', 'pro', 'agency', 'enterprise'],
    description: 'Basic analytics dashboard',
  },
  {
    key: 'analytics.advanced',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Advanced analytics with exports',
  },
  {
    key: 'analytics.reports',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'Scheduled reports',
  },

  // AI Features
  {
    key: 'ai.copy_generation',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'AI-powered copy generation',
  },
  {
    key: 'ai.subject_optimizer',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'AI subject line optimization',
  },
  {
    key: 'ai.inbox_assist',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'AI inbox reply suggestions',
  },

  // Integrations
  {
    key: 'integrations.shopify',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Shopify integration',
  },
  {
    key: 'integrations.woocommerce',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'WooCommerce integration',
  },
  {
    key: 'integrations.razorpay',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Razorpay payment events',
  },
  {
    key: 'integrations.api',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'REST API access',
  },
  {
    key: 'integrations.webhooks',
    enabled: true,
    plans: ['pro', 'agency', 'enterprise'],
    description: 'Outbound webhooks',
  },

  // Agency Features
  {
    key: 'agency.multi_workspace',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'Multiple workspaces',
  },
  {
    key: 'agency.white_label',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'White-label branding',
  },
  {
    key: 'agency.client_billing',
    enabled: true,
    plans: ['agency', 'enterprise'],
    description: 'Client billing management',
  },

  // Enterprise Features
  {
    key: 'enterprise.sso',
    enabled: true,
    plans: ['enterprise'],
    description: 'SAML SSO authentication',
  },
  {
    key: 'enterprise.audit_logs',
    enabled: true,
    plans: ['enterprise'],
    description: 'Detailed audit logs',
  },
  {
    key: 'enterprise.byop',
    enabled: true,
    plans: ['enterprise'],
    description: 'Bring your own provider',
  },
];

export const getFeaturesByPlan = (plan: PlanTier): string[] => {
  return featureFlags
    .filter((f) => f.enabled && f.plans.includes(plan))
    .map((f) => f.key);
};

export const isFeatureEnabled = (
  key: string,
  plan: PlanTier,
  tenantOverrides?: Record<string, boolean>
): boolean => {
  // Check tenant-level override first
  if (tenantOverrides && key in tenantOverrides) {
    return tenantOverrides[key];
  }

  // Fall back to plan-based feature flag
  const feature = featureFlags.find((f) => f.key === key);
  return feature ? feature.enabled && feature.plans.includes(plan) : false;
};

