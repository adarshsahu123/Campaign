// ===========================================
// Channel Configuration
// Define all messaging channels
// ===========================================

import type { ChannelConfig } from './types';

export const channelsConfig: ChannelConfig[] = [
  {
    id: 'email',
    name: 'Email',
    enabled: true,
    icon: 'Mail',
    color: '#3B82F6', // Blue
    providers: ['ses', 'sendgrid', 'mailgun'],
    defaultProvider: 'ses',
  },
  {
    id: 'sms',
    name: 'SMS',
    enabled: true,
    icon: 'MessageSquare',
    color: '#10B981', // Green
    providers: ['msg91', 'twofactor', 'kaleyra'],
    defaultProvider: 'msg91',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    enabled: true,
    icon: 'MessageCircle',
    color: '#25D366', // WhatsApp Green
    providers: ['gupshup', '360dialog', 'twilio'],
    defaultProvider: 'gupshup',
  },
];

export const getChannelConfig = (channelId: string): ChannelConfig | undefined => {
  return channelsConfig.find((c) => c.id === channelId);
};

export const getEnabledChannels = (): ChannelConfig[] => {
  return channelsConfig.filter((c) => c.enabled);
};

// Channel-specific limits and rules
export const channelRules = {
  email: {
    maxSubjectLength: 150,
    maxBodySize: 100 * 1024, // 100KB
    maxRecipients: 50, // per single send
    warmupRequired: true,
    warmupDays: 14,
    warmupStartVolume: 50,
    warmupMaxVolume: 10000,
  },
  sms: {
    maxLength: 160, // GSM-7
    maxLengthUnicode: 70,
    maxSegments: 4,
    dltRequired: true, // India
    nightRestriction: {
      enabled: true,
      start: '21:00',
      end: '09:00',
    },
    stopKeywords: ['STOP', 'UNSUB', 'UNSUBSCRIBE', 'END', 'CANCEL'],
  },
  whatsapp: {
    maxTemplateVars: 10,
    maxMediaSize: 16 * 1024 * 1024, // 16MB
    categories: ['MARKETING', 'UTILITY', 'AUTHENTICATION'],
    conversationWindow: 24 * 60 * 60 * 1000, // 24 hours
    qualityThreshold: 'MEDIUM',
  },
} as const;

export type ChannelRules = typeof channelRules;

