// ... existing code ...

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
