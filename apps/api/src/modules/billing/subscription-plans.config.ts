import { PlanTier } from '@viziqo/database';

export interface SubscriptionPlan {
  id: PlanTier;
  name: string;
  description: string;
  price: number;
  currency: string;
  interval: 'month' | 'year';
  stripePriceId?: string; // Stripe price ID (set after creating products in Stripe)
  features: string[];
  limits: {
    contacts: number;
    emailsPerMonth: number;
    smsPerMonth: number;
    whatsappPerMonth: number;
    automations: number;
    workspaces: number;
    users: number;
  };
  popular?: boolean;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: PlanTier.TRIAL,
    name: 'Free Trial',
    description: '14-day free trial to explore all features',
    price: 0,
    currency: 'USD',
    interval: 'month',
    features: [
      'Up to 500 contacts',
      '1,000 emails/month',
      '100 SMS/month',
      '50 WhatsApp messages/month',
      '3 automations',
      '1 workspace',
      '1 user',
      'Email support',
    ],
    limits: {
      contacts: 500,
      emailsPerMonth: 1000,
      smsPerMonth: 100,
      whatsappPerMonth: 50,
      automations: 3,
      workspaces: 1,
      users: 1,
    },
  },
  {
    id: PlanTier.STARTER,
    name: 'Starter',
    description: 'Perfect for small businesses getting started',
    price: 29,
    currency: 'USD',
    interval: 'month',
    features: [
      'Up to 5,000 contacts',
      '10,000 emails/month',
      '1,000 SMS/month',
      '500 WhatsApp messages/month',
      '10 automations',
      '2 workspaces',
      '3 users',
      'Email support',
      'Basic analytics',
    ],
    limits: {
      contacts: 5000,
      emailsPerMonth: 10000,
      smsPerMonth: 1000,
      whatsappPerMonth: 500,
      automations: 10,
      workspaces: 2,
      users: 3,
    },
  },
  {
    id: PlanTier.PRO,
    name: 'Pro',
    description: 'For growing businesses with advanced needs',
    price: 99,
    currency: 'USD',
    interval: 'month',
    popular: true,
    features: [
      'Up to 50,000 contacts',
      '100,000 emails/month',
      '10,000 SMS/month',
      '5,000 WhatsApp messages/month',
      'Unlimited automations',
      '5 workspaces',
      '10 users',
      'Priority support',
      'Advanced analytics',
      'API access',
      'Custom domains',
    ],
    limits: {
      contacts: 50000,
      emailsPerMonth: 100000,
      smsPerMonth: 10000,
      whatsappPerMonth: 5000,
      automations: -1, // -1 means unlimited
      workspaces: 5,
      users: 10,
    },
  },
  {
    id: PlanTier.AGENCY,
    name: 'Agency',
    description: 'For agencies managing multiple clients',
    price: 299,
    currency: 'USD',
    interval: 'month',
    features: [
      'Up to 200,000 contacts',
      '500,000 emails/month',
      '50,000 SMS/month',
      '25,000 WhatsApp messages/month',
      'Unlimited automations',
      '20 workspaces',
      '25 users',
      'Priority support',
      'Advanced analytics',
      'API access',
      'White-label options',
      'Client management',
    ],
    limits: {
      contacts: 200000,
      emailsPerMonth: 500000,
      smsPerMonth: 50000,
      whatsappPerMonth: 25000,
      automations: -1,
      workspaces: 20,
      users: 25,
    },
  },
  {
    id: PlanTier.ENTERPRISE,
    name: 'Enterprise',
    description: 'Custom solutions for large organizations',
    price: 0, // Custom pricing
    currency: 'USD',
    interval: 'month',
    features: [
      'Unlimited contacts',
      'Unlimited emails',
      'Unlimited SMS',
      'Unlimited WhatsApp',
      'Unlimited automations',
      'Unlimited workspaces',
      'Unlimited users',
      'Dedicated support',
      'Custom integrations',
      'SLA guarantee',
      'On-premise options',
      'Custom training',
    ],
    limits: {
      contacts: -1,
      emailsPerMonth: -1,
      smsPerMonth: -1,
      whatsappPerMonth: -1,
      automations: -1,
      workspaces: -1,
      users: -1,
    },
  },
];

/**
 * Get plan by ID
 */
export function getPlanById(planId: PlanTier): SubscriptionPlan | undefined {
  return SUBSCRIPTION_PLANS.find((plan) => plan.id === planId);
}

/**
 * Get plan limits
 */
export function getPlanLimits(planId: PlanTier) {
  const plan = getPlanById(planId);
  return plan?.limits || SUBSCRIPTION_PLANS[0].limits;
}

/**
 * Check if feature is available in plan
 */
export function isFeatureAvailable(planId: PlanTier, feature: string): boolean {
  const plan = getPlanById(planId);
  if (!plan) return false;

  // Enterprise has everything
  if (planId === PlanTier.ENTERPRISE) return true;

  // Check feature list
  return plan.features.some((f) => f.toLowerCase().includes(feature.toLowerCase()));
}
