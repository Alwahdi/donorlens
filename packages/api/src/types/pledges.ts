export type PledgeStatus = 'active' | 'fulfilled' | 'overdue' | 'cancelled' | 'written_off';
export type PledgeSchedule = 'one_time' | 'monthly' | 'quarterly' | 'annual';
/** @deprecated Use PledgeSchedule */
export type PledgeFrequency = PledgeSchedule;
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
  schedule: PledgeSchedule;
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
  schedule: PledgeSchedule;
  startDate: string;
  endDate?: string;
  notes?: string;
}

export interface UpdatePledgeInput {
  totalAmount?: number;
  endDate?: string;
  notes?: string;
  status?: PledgeStatus;
  reminderDaysBefore?: number;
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
  totalPledgedActive: number;
  totalReceived: number;
  fulfillmentRate: number;
  overdueCount: number;
  overdueAmount: number;
  countByStatus: Record<string, number>;
}

export interface PledgeReport {
  campaignId: string;
  campaignName: string;
  pledgeCount: number;
  totalPledged: number;
  totalPaid: number;
  fulfillmentRate: number;
}

export interface PortalPledge {
  id: string;
  organizationId: string;
  totalAmount: number;
  paidAmount: number;
  currency: string;
  status: PledgeStatus;
  schedule: PledgeSchedule;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  campaignName: string | null;
  fulfillmentPct: number;
  installments: PledgeInstallment[];
}

export interface PortalPaymentIntent {
  clientSecret: string;
  stripeAccountId: string;
  amountCents: number;
}
