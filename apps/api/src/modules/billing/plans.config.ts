// India-based pricing configuration
// This mirrors the shared config but avoids ESM import issues

export interface PlanConfig {
  id: string;
  name: string;
  price: number;
  currency: string;
  billingPeriod: 'monthly' | 'yearly';
  features: string[];
  limits: {
    contacts: number;
    emailCredits: number;
    smsCredits: number;
    waCredits: number;
    domains: number;
    seats: number;
    automations: number;
    workspaces: number;
  };
  popular?: boolean;
}

export const PLANS: PlanConfig[] = [
  {
    id: 'TRIAL',
    name: 'Free Trial',
    price: 0,
    currency: 'INR',
    billingPeriod: 'monthly',
    features: [
      'Full Pro features access',
      'Email campaigns',
      'SMS & WhatsApp preview',
      'Basic automation',
      'Analytics dashboard',
    ],
    limits: {
      contacts: 1000,
      emailCredits: 500,
      smsCredits: 50,
      waCredits: 25,
      domains: 1,
      seats: 1,
      automations: 2,
      workspaces: 1,
    },
  },
  {
    id: 'STARTER',
    name: 'Starter',
    price: 299,
    currency: 'INR',
    billingPeriod: 'monthly',
    features: [
      'Email campaigns',
      'Basic templates',
      '3 active automations',
      '1 custom domain',
      'Basic analytics',
      'Email support',
    ],
    limits: {
      contacts: 50000,
      emailCredits: 5000,
      smsCredits: 0,
      waCredits: 0,
      domains: 1,
      seats: 1,
      automations: 3,
      workspaces: 1,
    },
  },
  {
    id: 'GROWTH',
    name: 'Growth',
    price: 599,
    currency: 'INR',
    billingPeriod: 'monthly',
    features: [
      'Everything in Starter',
      'SMS & WhatsApp campaigns',
      'Advanced automation (10 active)',
      'Multi-channel campaigns',
      'Advanced analytics',
      'API access',
      'Priority email support',
    ],
    limits: {
      contacts: 100000,
      emailCredits: 10000,
      smsCredits: 500,
      waCredits: 200,
      domains: 2,
      seats: 3,
      automations: 10,
      workspaces: 1,
    },
  },
  {
    id: 'PRO',
    name: 'Pro',
    price: 999,
    currency: 'INR',
    billingPeriod: 'monthly',
    popular: true,
    features: [
      'Everything in Growth',
      'Unlimited automations',
      'Advanced segmentation',
      'A/B testing',
      'Smart Send (AI)',
      'Form builder',
      'WhatsApp inbox',
      'Priority support',
    ],
    limits: {
      contacts: 250000,
      emailCredits: 25000,
      smsCredits: 2000,
      waCredits: 1000,
      domains: 5,
      seats: 5,
      automations: -1,
      workspaces: 3,
    },
  },
  {
    id: 'AGENCY',
    name: 'Agency',
    price: 2999,
    currency: 'INR',
    billingPeriod: 'monthly',
    features: [
      'Everything in Pro',
      'Multi-client workspaces',
      'White-label branding',
      'Custom domain',
      'API access',
      'Client billing',
      'Template sharing',
      'Team collaboration',
      'Dedicated support',
    ],
    limits: {
      contacts: -1,
      emailCredits: 100000,
      smsCredits: 10000,
      waCredits: 5000,
      domains: -1,
      seats: 15,
      automations: -1,
      workspaces: -1,
    },
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    price: -1,
    currency: 'INR',
    billingPeriod: 'monthly',
    features: [
      'Everything in Agency',
      'BYOP (Bring Your Own Provider)',
      'SSO (SAML)',
      'SLA guarantees',
      'Dedicated infrastructure',
      'Custom integrations',
      'Dedicated account manager',
      'On-call support',
    ],
    limits: {
      contacts: -1,
      emailCredits: -1,
      smsCredits: -1,
      waCredits: -1,
      domains: -1,
      seats: -1,
      automations: -1,
      workspaces: -1,
    },
  },
];

export const getPlanById = (planId: string): PlanConfig | undefined => {
  return PLANS.find((p) => p.id === planId);
};

export const getPlanLimits = (planId: string) => {
  return getPlanById(planId)?.limits;
};

