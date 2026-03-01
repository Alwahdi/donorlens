/**
 * Status Types
 */

export type DonationStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'cancelled';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'ended' | 'archived';
export type DonorStatus = 'active' | 'lapsed' | 'major' | 'inactive';

export const DONATION_STATUS_LABELS: Record<DonationStatus, string> = {
  pending: 'Pending',
  completed: 'Completed',
  failed: 'Failed',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  paused: 'Paused',
  ended: 'Ended',
  archived: 'Archived',
};

export const DONOR_STATUS_LABELS: Record<DonorStatus, string> = {
  active: 'Active',
  lapsed: 'Lapsed',
  major: 'Major Donor',
  inactive: 'Inactive',
};

// Separate objects for each status type to avoid key conflicts
export const DONATION_STATUS_COLORS: Record<DonationStatus, string> = {
  pending: 'warning',
  completed: 'success',
  failed: 'error',
  refunded: 'info',
  cancelled: 'default',
};

export const CAMPAIGN_STATUS_COLORS: Record<CampaignStatus, string> = {
  draft: 'default',
  active: 'success',
  paused: 'warning',
  ended: 'info',
  archived: 'default',
};

export const DONOR_STATUS_COLORS: Record<DonorStatus, string> = {
  active: 'success',
  lapsed: 'warning',
  major: 'info',
  inactive: 'default',
};

// Combined object for backward compatibility (use type assertion)
export const STATUS_COLORS = {
  ...DONATION_STATUS_COLORS,
  ...CAMPAIGN_STATUS_COLORS,
  ...DONOR_STATUS_COLORS,
} as Record<string, string>;

export const DONATION_STATUS_TOOLTIPS: Record<DonationStatus, string> = {
  pending: 'Payment is being processed',
  completed: 'Payment was successful',
  failed: 'Payment failed',
  refunded: 'Payment was refunded',
  cancelled: 'Payment was cancelled',
};

export const CAMPAIGN_STATUS_TOOLTIPS: Record<CampaignStatus, string> = {
  draft: 'Campaign is not yet published',
  active: 'Campaign is currently running',
  paused: 'Campaign is temporarily paused',
  ended: 'Campaign has ended',
  archived: 'Campaign is archived',
};

export const DONOR_STATUS_TOOLTIPS: Record<DonorStatus, string> = {
  active: 'Donor has given recently',
  lapsed: 'Donor has not given recently',
  major: 'High-value donor',
  inactive: 'Donor has not given in a long time',
};

// Combined object for backward compatibility (use type assertion)
export const STATUS_TOOLTIPS = {
  ...DONATION_STATUS_TOOLTIPS,
  ...CAMPAIGN_STATUS_TOOLTIPS,
  ...DONOR_STATUS_TOOLTIPS,
} as Record<string, string>;
