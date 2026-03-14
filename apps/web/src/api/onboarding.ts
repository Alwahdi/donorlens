/**
 * Onboarding API Client
 *
 * Type-safe HTTP client for the org onboarding & verification endpoints.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

async function fetchWithCredentials<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string>),
  };

  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: 'Request failed',
      message: response.statusText,
    }));
    throw new Error(error.message || error.error?.message || error.error || 'Request failed');
  }

  return response.json();
}

// ---------------------------------------------------------------------------
// Types mirroring the backend
// ---------------------------------------------------------------------------

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';

export interface OnboardingSteps {
  orgProfile: string | null;
  nonprofitDetails: string | null;
  address: string | null;
  leadership: string | null;
  reviewSubmit: string | null;
}

export interface OnboardingStatus {
  organizationId: string;
  isComplete: boolean;
  completedAt: string | null;
  verificationStatus: VerificationStatus;
  steps: OnboardingSteps;
  draftData: Record<string, any>;
}

export interface OrgProfilePayload {
  name: string;
  website?: string;
  phone?: string;
  logoUrl?: string;
}

export interface NonprofitDetailsPayload {
  einNumber?: string;
  nonprofitType: '501c3' | '501c4' | 'fiscal_sponsor' | 'other';
  missionStatement: string;
  foundedYear?: number;
  annualBudgetRange?: 'under_100k' | '100k_500k' | '500k_1m' | '1m_5m' | 'over_5m';
}

export interface AddressPayload {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface LeadershipPayload {
  title: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  isAuthorizedSigner?: boolean;
}

export interface SubmitPayload {
  termsAccepted: true;
  privacyAccepted: true;
  attestOrganizationLegitimate: true;
}

export interface EINVerificationOrg {
  name: string;
  ein: string;
  city: string | null;
  state: string | null;
  nteeCode: string | null;
  rulingDate: string | null;
  revenue: number | null;
  assets: number | null;
  subsection: string | null;
}

export interface EINVerificationResult {
  verified: boolean;
  organization?: EINVerificationOrg;
  matchScore?: number;
  reasons?: string[];
}

// ---------------------------------------------------------------------------
// API methods
// ---------------------------------------------------------------------------

export const onboardingApi = {
  /** Get current onboarding status */
  getStatus: (): Promise<{ data: OnboardingStatus }> =>
    fetchWithCredentials('/api/onboarding/status'),

  /** Step 1 — Save org profile */
  saveOrgProfile: (data: OrgProfilePayload): Promise<{ data: OnboardingStatus }> =>
    fetchWithCredentials('/api/onboarding/steps/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Step 2 — Save nonprofit details */
  saveNonprofitDetails: (data: NonprofitDetailsPayload): Promise<{ data: OnboardingStatus }> =>
    fetchWithCredentials('/api/onboarding/steps/nonprofit', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Step 3 — Save address */
  saveAddress: (data: AddressPayload): Promise<{ data: OnboardingStatus }> =>
    fetchWithCredentials('/api/onboarding/steps/address', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Step 4 — Save leadership info */
  saveLeadership: (data: LeadershipPayload): Promise<{ data: OnboardingStatus }> =>
    fetchWithCredentials('/api/onboarding/steps/leadership', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  /** Step 5 — Submit for verification */
  submit: (data: SubmitPayload): Promise<{ data: OnboardingStatus }> =>
    fetchWithCredentials('/api/onboarding/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /** Get verification record details */
  getVerification: (): Promise<{ data: any }> =>
    fetchWithCredentials('/api/onboarding/verification'),

  /** Quick EIN check — returns ProPublica match data without persisting */
  verifyEIN: (ein: string, orgName?: string): Promise<{ data: EINVerificationResult }> =>
    fetchWithCredentials('/api/onboarding/verify-ein', {
      method: 'POST',
      body: JSON.stringify({ ein, orgName }),
    }),
};
