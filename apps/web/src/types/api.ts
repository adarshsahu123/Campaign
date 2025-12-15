// API Response Types

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Billing Types
export type PlanTier = 'TRIAL' | 'STARTER' | 'PRO' | 'AGENCY' | 'ENTERPRISE';
export type SubscriptionStatus = 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'PAUSED';
export type InvoiceStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface SubscriptionPlan {
  id: PlanTier;
  name: string;
  description: string;
  price: number;
  currency: string;
  interval: 'month' | 'year';
  stripePriceId?: string;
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

export interface Subscription {
  plan: PlanTier;
  subscriptionStatus: SubscriptionStatus;
  subscriptionId: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialStartAt: string | null;
  trialEndAt: string | null;
  trialConverted: boolean;
  stripeSubscription: any;
  invoices: Invoice[];
}

export interface TrialStatus {
  isTrialActive: boolean;
  daysRemaining: number;
  trialEndAt: string | null;
  trialStartAt: string | null;
  trialConverted: boolean;
}

export interface UsageMetrics {
  contacts: number;
  emailsSent: number;
  smsSent: number;
  whatsappSent: number;
  automations: number;
  workspaces: number;
  users: number;
}

export interface UsageLimits {
  contacts: number;
  emailsPerMonth: number;
  smsPerMonth: number;
  whatsappPerMonth: number;
  automations: number;
  workspaces: number;
  users: number;
}

export interface UsageStatus {
  metrics: UsageMetrics;
  limits: UsageLimits;
  usagePercentages: {
    contacts: number;
    emails: number;
    sms: number;
    whatsapp: number;
    automations: number;
    workspaces: number;
    users: number;
  };
  isOverLimit: {
    contacts: boolean;
    emails: boolean;
    sms: boolean;
    whatsapp: boolean;
    automations: boolean;
    workspaces: boolean;
    users: boolean;
  };
}

export interface Invoice {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  currency: string;
  periodStart: string;
  periodEnd: string;
  status: InvoiceStatus;
  paidAt: string | null;
  pdfUrl: string | null;
  createdAt: string;
}

export interface CheckoutSession {
  subscriptionId?: string;
  sessionId?: string;
  keyId?: string;
  amount?: number;
  currency?: string;
  url?: string;
  gateway: 'razorpay' | 'stripe';
}

// Campaign Types
export interface Campaign {
  id: string;
  name: string;
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP';
  status: 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'PAUSED' | 'CANCELLED';
  subject?: string;
  content: any;
  createdAt: string;
  updatedAt?: string;
  scheduleAt?: string | null;
  sentAt?: string | null;
  totalRecipients: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  segment?: { id: string; name: string } | null;
  // Progress tracking (added for pause/resume functionality)
  sentCount?: number;
  queuedCount?: number;
  progressPercentage?: number;
}

export interface CampaignsResponse {
  data: Campaign[];
  pagination: Pagination;
}

export interface CampaignStats {
  totalCampaigns: number;
  totalSent: number;
  totalDelivered: number;
  totalOpened: number;
  totalClicked: number;
}

// Contact Types
export interface Contact {
  id: string;
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  tags: string[]; // From Prisma: tags String[]
  status: 'ACTIVE' | 'UNSUBSCRIBED' | 'BOUNCED' | 'COMPLAINED' | 'SUPPRESSED';
  consentEmail: boolean;
  consentSMS: boolean;
  consentWA: boolean;
  createdAt: string;
  updatedAt?: string | null;
  // Engagement scores (optional)
  emailScore?: number | null;
  smsScore?: number | null;
  waScore?: number | null;
  // When fetched with include, these may be present
  messages?: any[];
  events?: Array<{
    id: string;
    type: string;
    timestamp: string;
    payload?: any;
  }>;
}

export interface ContactsResponse {
  data: Contact[];
  pagination: Pagination;
}

export interface ContactStats {
  total: number;
  subscribed: number;
  unsubscribed: number;
  withEmail: number;
  withPhone: number;
  withTags: number;
}

export interface BulkImportResponse {
  success: number;
  failed: number;
  skipped: number;
  updated: number;
  errors: Array<{ row: number; contact: string; error: string }>;
}

export interface UploadResponse {
  id: string;
  s3Key?: string;
  originalName?: string;
  filename?: string;
  size?: number;
  mimeType?: string;
  folder?: string;
  url: string;
  message?: string;
}

export interface ImageUploadResponse {
  url: string;
  id: string;
  s3Key?: string;
  originalName?: string;
  size?: number;
  mimeType?: string;
}

// Segment Types
export interface Segment {
  id: string;
  name: string;
  description?: string | null;
  isDynamic: boolean;
  cachedCount?: number | null;
  lastCountedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  rules: {
    operator: 'AND' | 'OR';
    rules: Array<{
      field: string;
      operator: string;
      value: string;
    }>;
  } | any; // JSON from Prisma
}

export interface SegmentPreviewResponse {
  contacts: Contact[];
  total: number;
}

// WhatsApp Template Types
export interface WATemplate {
  id: string;
  workspaceId: string;
  bspTemplateId: string;
  name: string;
  language: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  headerType?: string | null;
  headerContent?: string | null;
  bodyText: string;
  footerText?: string | null;
  buttons?: any;
  variables?: any;
  status: 'APPROVED' | 'PENDING' | 'REJECTED';
  rejectionReason?: string | null;
  qualityScore?: string | null;
  lastSyncedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WATemplatesResponse {
  data: WATemplate[];
  count: number;
}

export interface WATemplateSyncResponse {
  success: boolean;
  synced: number;
  created: number;
  updated: number;
  message: string;
}

