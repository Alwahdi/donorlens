export interface ReceiptSettings {
  id: string;
  organizationId: string;
  headerText: string | null;
  footerText: string | null;
  legalText: string | null;
  signatureName: string | null;
  signatureTitle: string | null;
  logoUrl: string | null;
  receiptPrefix: string;
  nextSequence: number;
  includeEin: boolean;
  includeAddress: boolean;
  includeLogo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaxReceiptLogEntry {
  id: string;
  organizationId: string;
  contactId: string | null;
  receiptType: 'individual' | 'year_end';
  donationId: string | null;
  fiscalYear: number | null;
  receiptNumber: string;
  totalAmount: number;
  donationCount: number;
  status: 'generated' | 'sent' | 'failed' | 'downloaded';
  sentToEmail: string | null;
  sentAt: Date | null;
  downloadedAt: Date | null;
  errorMessage: string | null;
  batchId: string | null;
  generatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface YearEndPreviewData {
  contact: { id: string; firstName: string; lastName: string; email: string };
  fiscalYear: number;
  totalGiven: number;
  giftCount: number;
  donations: Array<{
    id: string;
    amount: number;
    date: string;
    receiptNumber: string | null;
    campaignName: string | null;
  }>;
}

export interface BatchStatus {
  batchId: string;
  total: number;
  generated: number;
  sent: number;
  failed: number;
  isComplete: boolean;
}
