export type MatchRequestStatus = 'pending' | 'submitted' | 'approved' | 'received' | 'denied' | 'expired';

export interface MatchingGiftCompany {
  id: string;
  name: string;
  domain: string | null;
  matchRatio: number;
  minAmount: number;
  maxAmount: number | null;
  annualMax: number | null;
  eligibilityNotes: string | null;
  submissionUrl: string | null;
  verificationRequired: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MatchingGiftRequest {
  id: string;
  organizationId: string;
  donationId: string;
  contactId: string | null;
  companyId: string;
  companyName: string;
  donorEmail: string | null;
  status: MatchRequestStatus;
  estimatedAmount: number | null;
  receivedAmount: number | null;
  matchedDonationId: string | null;
  submittedAt: Date | null;
  approvedAt: Date | null;
  receivedAt: Date | null;
  deniedAt: Date | null;
  deniedReason: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MatchingGiftStats {
  totalPending: number;
  totalPendingAmount: number;
  totalReceived: number;
  totalReceivedAmount: number;
  totalEstimatedAmount: number;
  conversionRate: number;
  topCompanies: Array<{ companyName: string; requestCount: number; totalReceived: number }>;
}
