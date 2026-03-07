export type MatchRequestStatus = 'pending' | 'submitted' | 'approved' | 'denied' | 'received';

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
}

export interface MatchingGiftRequest {
  id: string;
  organizationId: string;
  donationId: string;
  contactId: string;
  companyId: string;
  companyName: string;
  donorEmail: string | null;
  status: MatchRequestStatus;
  estimatedAmount: number;
  receivedAmount: number | null;
  matchedDonationId: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  receivedAt: string | null;
  deniedAt: string | null;
  deniedReason: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined fields
  firstName?: string;
  lastName?: string;
  email?: string;
  donationAmount?: number;
  donationDate?: string;
}

export interface CreateMatchRequestInput {
  donationId: string;
  companyId: string;
  donorEmail?: string;
}

export interface UpdateMatchStatusInput {
  status: MatchRequestStatus;
  notes?: string;
  deniedReason?: string;
}

export interface RecordMatchReceivedInput {
  receivedAmount: number;
  date?: string;
  notes?: string;
}

export interface MatchRequestFilters {
  page?: number;
  limit?: number;
  status?: MatchRequestStatus;
  companyId?: string;
  contactId?: string;
  donationId?: string;
  search?: string;
}

export interface MatchingGiftStats {
  totalPending: number;
  totalPendingAmount: number;
  totalReceived: number;
  totalReceivedAmount: number;
  totalEstimatedAmount: number;
  conversionRate: number;
  topCompanies: Array<{
    companyName: string;
    requestCount: number;
    totalReceived: number;
  }>;
}

export interface CreateCompanyInput {
  name: string;
  domain?: string;
  matchRatio: number;
  minAmount?: number;
  maxAmount?: number;
  annualMax?: number;
  eligibilityNotes?: string;
  submissionUrl?: string;
  verificationRequired: boolean;
}

export interface UpdateCompanyInput {
  name?: string;
  domain?: string;
  matchRatio?: number;
  minAmount?: number;
  maxAmount?: number;
  annualMax?: number;
  eligibilityNotes?: string;
  submissionUrl?: string;
  verificationRequired?: boolean;
  isActive?: boolean;
}
