// ===========================================
// Provider Configuration
// Pluggable provider system
// ===========================================

import type { ProviderConfig } from './types';

export const providersConfig: ProviderConfig[] = [
  // Email Providers
  {
    id: 'ses',
    name: 'Amazon SES',
    type: 'email',
    enabled: true,
    isPrimary: true,
    weight: 100,
    config: {
      region: 'ap-south-1',
      maxSendRate: 50, // per second
      warmupRequired: true,
    },
  },
  {
    id: 'sendgrid',
    name: 'SendGrid',
    type: 'email',
    enabled: false,
    isPrimary: false,
    weight: 50,
    config: {
      maxSendRate: 100,
    },
  },

  // SMS Providers (India DLT)
  {
    id: 'msg91',
    name: 'MSG91',
    type: 'sms',
    enabled: true,
    isPrimary: true,
    weight: 100,
    config: {
      dltSupport: true,
      routes: ['promotional', 'transactional', 'otp'],
      maxSendRate: 200,
    },
  },
  {
    id: 'twofactor',
    name: '2Factor',
    type: 'sms',
    enabled: true,
    isPrimary: false,
    weight: 50,
    config: {
      dltSupport: true,
      routes: ['transactional', 'otp'],
    },
  },
  {
    id: 'kaleyra',
    name: 'Kaleyra',
    type: 'sms',
    enabled: false,
    isPrimary: false,
    weight: 30,
    config: {
      dltSupport: true,
      international: true,
    },
  },

  // WhatsApp BSPs
  {
    id: 'meta',
    name: 'Meta WhatsApp Business API',
    type: 'whatsapp',
    enabled: true,
    isPrimary: true,
    weight: 100,
    config: {
      apiVersion: 'v21.0',
      mediaUploadEnabled: true,
      templateSync: true,
      cloudApi: true,
    },
  },
  {
    id: '360dialog',
    name: '360dialog',
    type: 'whatsapp',
    enabled: false,
    isPrimary: false,
    weight: 50,
    config: {
      cloudApi: true,
    },
  },

  // Payment Providers
  {
    id: 'razorpay',
    name: 'Razorpay',
    type: 'payment',
    enabled: true,
    isPrimary: true,
    weight: 100,
    config: {
      modes: ['upi', 'card', 'netbanking', 'wallet'],
      gstEnabled: true,
      autoCapture: true,
    },
  },
  {
    id: 'stripe',
    name: 'Stripe',
    type: 'payment',
    enabled: false,
    isPrimary: false,
    weight: 50,
    config: {
      international: true,
    },
  },
];

export const getProvidersByType = (type: ProviderConfig['type']): ProviderConfig[] => {
  return providersConfig
    .filter((p) => p.type === type && p.enabled)
    .sort((a, b) => b.weight - a.weight);
};

export const getPrimaryProvider = (type: ProviderConfig['type']): ProviderConfig | undefined => {
  return providersConfig.find((p) => p.type === type && p.enabled && p.isPrimary);
};

export const getFallbackProvider = (type: ProviderConfig['type']): ProviderConfig | undefined => {
  const providers = getProvidersByType(type);
  return providers.find((p) => !p.isPrimary);
};

// Provider health check configuration
export const providerHealthConfig = {
  checkInterval: 60000, // 1 minute
  failureThreshold: 3,
  recoveryThreshold: 2,
  circuitBreakerTimeout: 300000, // 5 minutes
};

