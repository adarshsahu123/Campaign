// Shared API types used by the web app.
// Keep these intentionally lightweight and aligned with backend DTOs.

export type Channel = 'EMAIL' | 'SMS' | 'WHATSAPP';

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Contacts
export interface Contact {
  id: string;
  workspaceId?: string;
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  status?: string | null;
  emailScore?: number | null;
  smsScore?: number |null;
  waScore?: number | null;
  events?: any[];
  tags?: string[];
  consentEmail?: boolean;
  consentSMS?: boolean;
  consentWA?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BulkImportResponse {
  success: boolean;
  message?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  failed?: number;
  errors?: Array<{ row?: number; contact?: string; error?: string; message?: string }>;
}

export interface ContactsResponse {
  data: Contact[];
  pagination: Pagination;
}

export interface ContactStats {
  // new API shape used in UI
  total: number;
  subscribed: number;
  unsubscribed?: number;
  withEmail: number;
  withPhone: number;
  withTags: number;

  // legacy aliases (some APIs may still return these)
  totalContacts?: number;
  activeContacts?: number;
  unsubscribedContacts?: number;
  contactsWithEmail?: number;
  contactsWithPhone?: number;
}

// Campaigns
export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  channel: Channel;
  status: string;
  subject?: string | null;
  content?: any;
  segmentId?: string | null;
  scheduleAt?: string | null;
  sentAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  // metrics (optional)
  sent?: number;
  delivered?: number;
  opened?: number;
  clicked?: number;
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
  deliveryRate: number;
  openRate: number;
  clickRate: number;
  byChannel?: Record<string, any>;
}

// WhatsApp Templates
export interface WATemplate {
  id: string;
  workspaceId: string;
  name: string;
  language: string;
  category: string;
  status: string;
  headerContent?: string;
  bodyText: string;
  footerText?: string;
  rejectionReason?: string;
  variables?: Record<string, any> | null;
  bspTemplateId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface WATemplatesResponse {
  data: WATemplate[];
  pagination?: Pagination;
}

export interface WATemplateSyncResponse {
  success: boolean;
  message?: string;
  synced?: number;
}

// Uploads
export interface UploadResponse {
  id: string;
  url: string;
  key?: string;
  filename?: string;
  originalName?: string;
  size?: number;
  mimeType?: string;
}

export interface ImageUploadResponse {
  id?: string;
  url: string;
  key?: string;
  filename?: string;
  originalName?: string;
  size?: number;
  mimeType?: string;
}

// Segments
export interface Segment {
  id: string;
  workspaceId?: string;
  name: string;
  description?: string | null;
  rules?: any;
  cachedCount?: number;
  isDynamic?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface SegmentPreviewResponse {
  contacts: Contact[];
  total: number;
}

// Billing
export interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string;
  price: number; // UI expects a single price
  priceMonthly?: number;
  priceYearly?: number;
  currency?: string;
  features: string[];
  stripePriceId?: string;
  popular?: boolean;
  limits: Record<string, number>;
}

export interface Subscription {
  status?: string;
  planId?: string;
  plan: string;
  subscriptionStatus: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd?: boolean;
}

export interface CheckoutSession {
  gateway: 'stripe' | 'razorpay';
  sessionId?: string;
  url?: string;
  razorpayOrderId?: string;
  amount?: number;
  currency?: string;
  keyId?: string;
  subscriptionId?: string;
}

export interface TrialStatus {
  isTrialActive: boolean;
  trialEndAt?: string | null;
  daysRemaining?: number | null;
}

export interface UsageStatus {
  metrics: Record<string, number>;
  limits: Record<string, number>;
  usagePercentages: Record<string, number>;
  isOverLimit: Record<string, boolean>;
}

export interface Invoice {
  id: string;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
  pdfUrl?: string | null;
  invoiceNumber?: string;
  periodStart: string;
  periodEnd: string;
  total: number;
}

// Forms
export interface FormField {
  id: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'number' | 'date';
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface FormStyles {
  primaryColor?: string;
  backgroundColor?: string;
  fontFamily?: string;
  borderRadius?: string;
  buttonStyle?: 'filled' | 'outlined' | 'text';
}

export interface Form {
  id: string;
  workspaceId: string;
  name: string;
  description?: string;
  fields: FormField[];
  styles?: FormStyles;
  successMessage?: string;
  redirectUrl?: string;
  autoTags: string[];
  automationId?: string;
  slug: string;
  isPublished: boolean;
  views: number;
  submissions: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    formSubmissions: number;
  };
}

export interface FormSubmission {
  id: string;
  formId: string;
  contactId?: string;
  data: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  createdAt: string;
  contact?: {
    id: string;
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
  };
}

export interface FormSubmissionsResponse {
  submissions: FormSubmission[];
  total: number;
  limit: number;
  offset: number;
}
