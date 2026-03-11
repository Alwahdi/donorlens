export type DataRequestType = 'export' | 'erasure';
export type DataRequestStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface DataRequest {
  id: string;
  organizationId: string;
  contactId: string;
  contactEmail: string;
  type: DataRequestType;
  status: DataRequestStatus;
  requestedBy: string;
  processedAt: string | null;
  downloadUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDataRequestInput {
  contactId: string;
  contactEmail: string;
  type: DataRequestType;
}

export interface ConsentRecord {
  id: string;
  organizationId: string;
  contactId: string;
  consentType: string;
  granted: boolean;
  grantedAt: string | null;
  revokedAt: string | null;
  ipAddress: string | null;
  source: string;
}

export interface DataRetentionPolicy {
  id: string;
  organizationId: string;
  entityType: string;
  retentionDays: number;
  action: 'anonymize' | 'delete';
  enabled: boolean;
}
