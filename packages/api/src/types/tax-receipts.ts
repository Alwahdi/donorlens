export interface ReceiptSettings {
  id: string;
  organizationId: string;
  receiptPrefix: string;
  nextSequence: number;
  orgLegalName: string | null;
  orgEin: string | null;
  orgAddress: string | null;
  signatureName: string | null;
  signatureTitle: string | null;
  footerText: string | null;
  logoUrl: string | null;
}

export interface UpdateReceiptSettingsInput {
  receiptPrefix?: string;
  orgLegalName?: string;
  orgEin?: string;
  orgAddress?: string;
  signatureName?: string;
  signatureTitle?: string;
  footerText?: string;
  logoUrl?: string;
}

export interface TaxReceiptLogEntry {
  id: string;
  organizationId: string;
  contactId: string;
  donationId: string | null;
  receiptNumber: string;
  receiptType: string;
  fiscalYear: number | null;
  amount: number;
  sentAt: string | null;
  sentTo: string | null;
  batchId: string | null;
  createdAt: string;
}

export interface ReceiptLogFilters {
  page?: number;
  limit?: number;
  contactId?: string;
  fiscalYear?: number;
  receiptType?: string;
}

export interface YearEndPreview {
  year: number;
  totalDonors: number;
  totalAmount: number;
  donors: Array<{
    contactId: string;
    firstName: string;
    lastName: string;
    email: string;
    totalAmount: number;
    giftCount: number;
  }>;
}

export interface BatchStatus {
  batchId: string;
  total: number;
  completed: number;
  failed: number;
  status: 'processing' | 'completed' | 'failed';
}
