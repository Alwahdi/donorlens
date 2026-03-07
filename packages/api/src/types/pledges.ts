export type PledgeStatus = 'active' | 'fulfilled' | 'partial' | 'overdue' | 'canceled';
export type PledgeFrequency = 'one_time' | 'monthly' | 'quarterly' | 'annual';
export type InstallmentStatus = 'pending' | 'paid' | 'overdue' | 'waived';

export interface Pledge {
  id: string;
  organizationId: string;
  contactId: string;
  campaignId: string | null;
  totalAmount: number;
  paidAmount: number;
  currency: string;
  status: PledgeStatus;
  frequency: PledgeFrequency;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined fields
  firstName?: string;
  lastName?: string;
  email?: string;
  campaignName?: string;
  fulfillmentPct?: number;
}

export interface PledgeInstallment {
  id: string;
  pledgeId: string;
  amount: number;
  dueDate: string;
  status: InstallmentStatus;
  paidDate: string | null;
  donationId: string | null;
  notes: string | null;
}

export interface PledgeWithInstallments extends Pledge {
  installments: PledgeInstallment[];
}

export interface CreatePledgeInput {
  contactId: string;
  campaignId?: string;
  totalAmount: number;
  frequency: PledgeFrequency;
  startDate: string;
  endDate?: string;
  notes?: string;
}

export interface UpdatePledgeInput {
  totalAmount?: number;
  frequency?: PledgeFrequency;
  startDate?: string;
  endDate?: string;
  notes?: string;
  status?: PledgeStatus;
}

export interface RecordPledgePaymentInput {
  installmentId: string;
  amount: number;
  date?: string;
  notes?: string;
}

export interface PledgeFilters {
  page?: number;
  limit?: number;
  status?: PledgeStatus;
  contactId?: string;
  campaignId?: string;
  search?: string;
}

export interface PledgeStats {
  totalActive: number;
  totalPledgedAmount: number;
  totalPaidAmount: number;
  totalOutstanding: number;
  fulfillmentRate: number;
  overdueCount: number;
}

export interface PledgeReport {
  campaignId: string;
  campaignName: string;
  pledgeCount: number;
  totalPledged: number;
  totalPaid: number;
  fulfillmentRate: number;
}
