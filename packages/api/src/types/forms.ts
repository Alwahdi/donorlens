export type FormStatus = 'draft' | 'active' | 'archived';
export type FormType = 'donation' | 'event_registration' | 'contact';
export type FormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'number'
  | 'select'
  | 'textarea'
  | 'checkbox'
  | 'date';

export interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  required: boolean;
  placeholder?: string;
  options?: string[];
  defaultValue?: string;
}

export interface FormSettings {
  presetAmounts?: number[];
  allowCustomAmount?: boolean;
  minAmount?: number;
  maxAmount?: number;
  allowRecurring?: boolean;
  recurringDefault?: boolean;
  defaultFrequency?: 'monthly' | 'quarterly' | 'annually';
  thankYouMessage?: string;
  thankYouRedirectUrl?: string | null;
  confirmationEmail?: boolean;
  collectPhone?: boolean;
  collectAddress?: boolean;
  coverFeesOption?: boolean;
  coverFeesDefault?: boolean;
}

export interface FormBranding {
  primaryColor?: string;
  logoUrl?: string;
  headerImageUrl?: string;
  buttonText?: string;
  headerStyle?: string;
}

export interface Form {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  type: FormType;
  status: FormStatus;
  fields: FormField[];
  settings: FormSettings;
  branding: FormBranding;
  campaignId: string | null;
  eventId: string | null;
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
  paymentStatus: string;
  amountCents: number | null;
  createdAt: string;
}

export interface CreateFormInput {
  name: string;
  type?: FormType;
  description?: string;
  fields?: FormField[];
  settings?: FormSettings;
  branding?: FormBranding;
  campaignId?: string;
  eventId?: string;
}

export interface UpdateFormInput {
  name?: string;
  description?: string;
  status?: FormStatus;
  fields?: FormField[];
  settings?: FormSettings;
  branding?: FormBranding;
  campaignId?: string | null;
  eventId?: string | null;
}

export interface FormFilters {
  page?: number;
  limit?: number;
  status?: FormStatus;
  type?: FormType;
  search?: string;
}

export interface FormAnalytics {
  viewCount: number;
  submissionCount: number;
  conversionRate: number;
  totalRaised: number;
  averageDonation: number;
}

export interface FormEmbedCode {
  iframe: string;
  hostedUrl: string;
}
