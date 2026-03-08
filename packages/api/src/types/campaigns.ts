export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';
export type CampaignType = 'Annual' | 'Special' | 'Program' | 'Capital';

export interface DonationTier {
  name: string;
  amount: number;
  description?: string;
  emoji?: string;
}

/** Frontend-facing Campaign shape (camelCase) */
export interface Campaign {
  id: string;
  name: string;
  slug: string;
  description?: string;
  type?: CampaignType;
  status: CampaignStatus;
  goalAmount: number;
  raisedAmount: number;
  donorCount: number;
  startDate?: string;
  endDate?: string;
  imageUrl?: string;
  donationTiers?: DonationTier[] | null;
  isTemplate?: boolean;
  templateName?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Raw snake_case record as returned by the backend */
export interface CampaignRecord {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description?: string;
  type?: CampaignType;
  status: CampaignStatus;
  goal_amount?: number;
  raised_amount?: number;
  donor_count?: number;
  start_date?: string;
  end_date?: string;
  image_url?: string;
  donation_tiers?: DonationTier[] | null;
  is_template?: boolean;
  template_name?: string | null;
  created_at: string;
  updated_at: string;
}

/** Map a raw API record to the frontend Campaign shape */
export function mapCampaign(r: CampaignRecord | Record<string, any>): Campaign {
  const rec = r as any;
  return {
    id: rec.id,
    name: rec.name,
    slug: rec.slug,
    description: rec.description,
    type: rec.type,
    status: rec.status,
    goalAmount: rec.goalAmount ?? rec.goal_amount ?? 0,
    raisedAmount: rec.raisedAmount ?? rec.raised_amount ?? 0,
    donorCount: rec.donorCount ?? rec.donor_count ?? 0,
    startDate: rec.startDate ?? rec.start_date,
    endDate: rec.endDate ?? rec.end_date,
    imageUrl: rec.imageUrl ?? rec.image_url,
    donationTiers: rec.donationTiers ?? rec.donation_tiers ?? null,
    isTemplate: rec.isTemplate ?? rec.is_template ?? false,
    templateName: rec.templateName ?? rec.template_name ?? null,
    createdAt: rec.createdAt ?? rec.created_at,
    updatedAt: rec.updatedAt ?? rec.updated_at,
  };
}

export interface CreateCampaignInput {
  name: string;
  description?: string;
  type?: CampaignType;
  status?: CampaignStatus;
  goal_amount?: number;
  start_date?: string;
  end_date?: string;
  image_url?: string;
  donation_tiers?: DonationTier[] | null;
}

export interface UpdateCampaignInput extends Partial<CreateCampaignInput> {
  slug?: string;
}

export interface CampaignListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: CampaignStatus;
  type?: CampaignType;
  startDateFrom?: string;
  startDateTo?: string;
  raisedMin?: number;
  raisedMax?: number;
  sortBy?: 'name' | 'created_at' | 'raised_amount' | 'goal_amount' | 'donor_count' | 'start_date';
  sortOrder?: 'asc' | 'desc';
}

export interface CampaignBulkStatusChangeInput {
  campaignIds: string[];
  status: CampaignStatus;
}

export interface CampaignBulkStatusChangeResult {
  succeeded: string[];
  failed: Array<{ id: string; error: string }>;
}

export interface CampaignSaveAsTemplateInput {
  templateName: string;
}

export interface CampaignActivityEntry {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  userId?: string;
  changes?: { before?: Record<string, unknown>; after?: Record<string, unknown> };
  ipAddress?: string;
  createdAt: string;
}
