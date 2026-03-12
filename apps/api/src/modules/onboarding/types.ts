/**
 * Onboarding Module — Types
 *
 * Shared TypeScript types for the org onboarding & verification domain.
 */

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';
export type OrgVerificationRecordStatus =
  | 'not_submitted'
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'info_requested';
export type NonprofitType = '501c3' | '501c4' | 'fiscal_sponsor' | 'other';
export type AnnualBudgetRange = 'under_100k' | '100k_500k' | '500k_1m' | '1m_5m' | 'over_5m';

export interface OnboardingStatus {
  organizationId: string;
  isComplete: boolean;
  completedAt: string | null;
  verificationStatus: VerificationStatus;
  steps: OnboardingSteps;
  draftData: Partial<OnboardingDraftData>;
}

export interface OnboardingSteps {
  orgProfile: string | null; // ISO timestamp or null
  nonprofitDetails: string | null;
  address: string | null;
  leadership: string | null;
  reviewSubmit: string | null;
}

export interface OnboardingDraftData {
  // Step 1 — Org Profile
  orgName: string;
  orgSlug: string;
  website: string;
  phone: string;
  logoUrl: string;
  // Step 2 — Nonprofit Details
  einNumber: string;
  nonprofitType: NonprofitType;
  missionStatement: string;
  foundedYear: number;
  annualBudgetRange: AnnualBudgetRange;
  // Step 3 — Address
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  // Step 4 — Leadership
  leadershipTitle: string;
  leadershipFirstName: string;
  leadershipLastName: string;
  leadershipEmail: string;
  leadershipPhone: string;
}

export interface OrganizationVerification {
  id: string;
  organizationId: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  status: OrgVerificationRecordStatus;
  rejectionReason: string | null;
  rejectionCode: string | null;
  notes: string | null;
  documentsSubmitted: string[];
  irsVerified: boolean;
  irsEinMatch: boolean | null;
  history: VerificationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface VerificationHistoryEntry {
  status: OrgVerificationRecordStatus;
  reason?: string;
  reviewedBy?: string;
  at: string;
}

export interface EINVerificationMeta {
  einVerifiedAt: string;
  einVerified: boolean;
  einMatchScore: number | null;
  einReasons: string[];
  einOrgData: {
    name: string;
    ein: string;
    city: string | null;
    state: string | null;
    nteeCode: string | null;
    subsection: string | null;
    revenue: number | null;
    assets: number | null;
  } | null;
}

export interface VerificationQueueItem {
  organizationId: string;
  organizationName: string;
  organizationEmail: string;
  einNumber: string | null;
  nonprofitType: string | null;
  submittedAt: string;
  status: OrgVerificationRecordStatus;
  irsVerified: boolean | null;
  irsEinMatch: boolean | null;
  einVerification: EINVerificationMeta | null;
}
