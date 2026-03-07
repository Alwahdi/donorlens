export type PledgeStatus = 'active' | 'fulfilled' | 'overdue' | 'cancelled' | 'written_off';
export type PledgeSchedule = 'one_time' | 'monthly' | 'quarterly' | 'annual';
export type InstallmentStatus = 'pending' | 'paid' | 'overdue' | 'cancelled' | 'written_off';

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
  startDate: Date;
  endDate: Date | null;
  notes: string | null;
  reminderDaysBefore: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PledgeInstallment {
  id: string;
  pledgeId: string;
  organizationId: string;
  amount: number;
  dueDate: Date;
  status: InstallmentStatus;
  paidAmount: number;
  paidDate: Date | null;
  donationId: string | null;
  reminderSent: boolean;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PledgeWithInstallments extends Pledge {
  installments: PledgeInstallment[];
  donorName: string;
  campaignName: string | null;
  fulfillmentPct: number;
}

export interface PledgeStats {
  totalPledgedActive: number;
  totalReceived: number;
  fulfillmentRate: number;
  overdueCount: number;
  overdueAmount: number;
  countByStatus: Record<PledgeStatus, number>;
}
