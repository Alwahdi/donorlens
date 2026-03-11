export type SuppressionReason =
  | 'hard_bounce'
  | 'soft_bounce'
  | 'complaint'
  | 'unsubscribe'
  | 'manual';
export type PreferenceFrequency = 'immediate' | 'weekly' | 'monthly';

export interface EmailSuppression {
  id: string;
  organizationId: string;
  email: string;
  reason: SuppressionReason;
  source: string | null;
  createdAt: string;
}

export interface EmailPreference {
  id: string;
  organizationId: string;
  email: string;
  donationReceipts: boolean;
  campaignUpdates: boolean;
  eventInvites: boolean;
  newsletters: boolean;
  frequency: PreferenceFrequency;
  updatedAt: string;
}

export interface PreferenceTokenPayload {
  orgId: string;
  email: string;
  iat: number;
  exp: number;
}
