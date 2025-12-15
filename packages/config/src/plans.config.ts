// ===========================================
// Pricing Plans Configuration
// All plans are configuration-driven
// ===========================================

import type { PlanConfig, PlanTier } from './types';

export const plansConfig: PlanConfig[] = [
  {
    id: 'trial',
    name: 'Free Trial',
    price: 0,
    currency: 'INR',
    billingPeriod: 'monthly',
    badge: '14 Days',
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
      trialDays: 14,
    },
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 199,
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
      smsCredits: 0, // Buy separately
      waCredits: 0, // Buy separately
      domains: 1,
      seats: 1,
      automations: 3,
      workspaces: 1,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 499,
    currency: 'INR',
    billingPeriod: 'monthly',
    popular: true,
    badge: 'Most Popular',
    features: [
      'Everything in Starter',
      'SMS & WhatsApp channels',
      'Unlimited automations',
      'Advanced segmentation',
      'A/B testing',
      'Smart Send (AI)',
      'Form builder',
      'WhatsApp inbox',
      'Priority support',
    ],
    limits: {
      contacts: 200000,
      emailCredits: 5000,
      smsCredits: 0, // Buy separately
      waCredits: 0, // Buy separately
      domains: 3,
      seats: 3,
      automations: -1, // Unlimited
      workspaces: 1,
    },
  },
  {
    id: 'agency',
    name: 'Agency',
    price: 1999,
    currency: 'INR',
    billingPeriod: 'monthly',
    badge: 'Best for Agencies',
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
      contacts: -1, // Unlimited
      emailCredits: 10000,
      smsCredits: 0, // Buy separately
      waCredits: 0, // Buy separately
      domains: 10,
      seats: 10,
      automations: -1, // Unlimited
      workspaces: -1, // Unlimited
    },
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: -1, // Custom pricing
    currency: 'INR',
    billingPeriod: 'monthly',
    badge: 'Custom',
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

// Credit pricing (per unit)
export const creditPricing = {
  email: {
    base: 0.001, // ₹0.001 per email after quota
    bulk: [
      { min: 10000, price: 0.0008 },
      { min: 50000, price: 0.0006 },
      { min: 100000, price: 0.0005 },
    ],
  },
  sms: {
    promotional: 0.18,
    transactional: 0.20,
    bulk: [
      { min: 10000, price: 0.15 },
      { min: 50000, price: 0.12 },
      { min: 100000, price: 0.10 },
    ],
  },
  whatsapp: {
    marketing: 0.80,
    utility: 0.35,
    authentication: 0.30,
    bulk: [
      { min: 5000, price: 0.70 },
      { min: 20000, price: 0.60 },
    ],
  },
} as const;

// Wallet top-up options
export const walletTopups = [
  { amount: 500, bonus: 0 },
  { amount: 1000, bonus: 50 },
  { amount: 2500, bonus: 150 },
  { amount: 5000, bonus: 400 },
  { amount: 10000, bonus: 1000 },
  { amount: 25000, bonus: 3000 },
];

export const getPlanConfig = (planId: PlanTier): PlanConfig | undefined => {
  return plansConfig.find((p) => p.id === planId);
};

export const getPlanLimits = (planId: PlanTier): PlanConfig['limits'] | undefined => {
  return getPlanConfig(planId)?.limits;
};

export const isWithinLimit = (
  planId: PlanTier,
  limitKey: keyof PlanConfig['limits'],
  currentValue: number
): boolean => {
  const limits = getPlanLimits(planId);
  if (!limits) return false;
  
  const limit = limits[limitKey];
  if (limit === undefined || limit === -1) return true; // Unlimited or undefined
  return currentValue < limit;
};

