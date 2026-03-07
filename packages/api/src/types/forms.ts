export type FormStatus = 'draft' | 'published' | 'archived';

export interface FormField {
  id: string;
  type: 'text' | 'email' | 'number' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'amount' | 'name';
  label: string;
  required: boolean;
  placeholder?: string;
  options?: string[];
  defaultValue?: string;
}

export interface FormSettings {
  thankYouMessage?: string;
  redirectUrl?: string;
  notifyEmails?: string[];
  allowAnonymous?: boolean;
  requirePayment?: boolean;
  suggestedAmounts?: number[];
  customAmountAllowed?: boolean;
}

export interface FormBranding {
  primaryColor?: string;
  logoUrl?: string;
  headerText?: string;
  backgroundColor?: string;
}

export interface Form {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  status: FormStatus;
  fields: FormField[];
  settings: FormSettings;
  branding: FormBranding;
  campaignId: string | null;
  viewCount: number;
  submissionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FormSubmission {
  id: string;
  formId: string;
  organizationId: string;
  contactId: string | null;
  donationId: string | null;
  data: Record<string, any>;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface CreateFormInput {
  name: string;
  description?: string;
  fields: FormField[];
  settings?: FormSettings;
  branding?: FormBranding;
  campaignId?: string;
}

export interface UpdateFormInput {
  name?: string;
  description?: string;
  status?: FormStatus;
  fields?: FormField[];
  settings?: FormSettings;
  branding?: FormBranding;
  campaignId?: string;
}

export interface FormFilters {
  page?: number;
  limit?: number;
  status?: FormStatus;
  search?: string;
}

export interface FormAnalytics {
  totalViews: number;
  totalSubmissions: number;
  conversionRate: number;
  recentSubmissions: FormSubmission[];
}

export interface FormEmbedCode {
  iframe: string;
  directUrl: string;
}
