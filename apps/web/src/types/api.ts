// API Response Types

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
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

