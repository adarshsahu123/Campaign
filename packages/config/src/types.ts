// ===========================================
// Core Configuration Types
// ===========================================

export type Channel = 'email' | 'sms' | 'whatsapp';

export type PlanTier = 'TRIAL' | 'STARTER' | 'GROWTH' | 'PRO' | 'AGENCY' | 'ENTERPRISE';

export type ProviderType = 'email' | 'sms' | 'whatsapp' | 'payment';

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  plans: PlanTier[];
  description: string;
}

export interface ChannelConfig {
  id: Channel;
  name: string;
  enabled: boolean;
  icon: string;
  color: string;
  providers: string[];
  defaultProvider: string;
}

export interface PlanConfig {
  id: PlanTier;
  name: string;
  price: number;
  currency: string;
  billingPeriod: 'monthly' | 'yearly';
  features: string[];
  limits: PlanLimits;
  badge?: string;
  popular?: boolean;
}

export interface PlanLimits {
  contacts: number;
  emailCredits: number;
  smsCredits: number;
  waCredits: number;
  domains: number;
  seats: number;
  automations: number;
  workspaces: number;
  trialDays?: number;
}

export interface ProviderConfig {
  id: string;
  name: string;
  type: ProviderType;
  enabled: boolean;
  isPrimary: boolean;
  weight: number;
  config: Record<string, unknown>;
}

export interface ThemeConfig {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    foreground: string;
    muted: string;
    border: string;
    success: string;
    warning: string;
    error: string;
  };
  fonts: {
    heading: string;
    body: string;
    mono: string;
  };
  radius: string;
  mode: 'light' | 'dark';
}

export interface TenantConfig {
  id: string;
  name: string;
  plan: PlanTier;
  features: Record<string, boolean>;
  channels: Record<Channel, boolean>;
  branding: {
    logo?: string;
    favicon?: string;
    primaryColor?: string;
    customDomain?: string;
  };
  limits: Partial<PlanLimits>;
}

