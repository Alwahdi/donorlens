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

export interface UpdateEmailPreferenceInput {
  donationReceipts?: boolean;
  campaignUpdates?: boolean;
  eventInvites?: boolean;
  newsletters?: boolean;
  frequency?: PreferenceFrequency;
}

export interface PublicEmailPreference extends EmailPreference {
  suppressed: boolean;
}

export interface PublicUpdateEmailPreferenceInput extends UpdateEmailPreferenceInput {
  unsubscribeAll?: boolean;
}
