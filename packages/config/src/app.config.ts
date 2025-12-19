// ===========================================
// Application Configuration
// ===========================================

export const appConfig = {
  name: 'VIZIQO',
  tagline: 'Multi-Channel Marketing Automation',
  description: 'Email, SMS & WhatsApp campaigns made simple for Indian businesses',
  version: '0.1.0',
  
  // Database
  database: {
    type: 'postgresql' as const,
    name: 'viziqo',
  },

  urls: {
    app: process.env.APP_URL || 'http://localhost:3000',
    api: process.env.API_URL || 'http://localhost:4000',
    docs: 'https://docs.viziqo.com',
    support: 'https://support.viziqo.com',
  },

  company: {
    name: 'VIZIQO Technologies',
    country: 'India',
    supportEmail: 'support@viziqo.com',
    salesEmail: 'sales@viziqo.com',
  },

  defaults: {
    language: 'en',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    dateFormat: 'DD MMM YYYY',
    timeFormat: 'hh:mm A',
  },

  security: {
    jwtExpiresIn: '15m',
    refreshTokenExpiresIn: '7d',
    passwordMinLength: 8,
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
    sessionTimeout: 30 * 60 * 1000, // 30 minutes
  },

  upload: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedImageTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    allowedDocTypes: ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    maxContactsPerImport: 100000,
  },

  pagination: {
    defaultLimit: 25,
    maxLimit: 100,
  },

  rateLimit: {
    global: {
      ttl: 60,
      limit: 100,
    },
    auth: {
      ttl: 60,
      limit: 10,
    },
    api: {
      ttl: 60,
      limit: 1000,
    },
  },
} as const;

export type AppConfig = typeof appConfig;

