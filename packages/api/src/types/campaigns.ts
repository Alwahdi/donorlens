export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';
export type CampaignType = 'Annual' | 'Special' | 'Program' | 'Capital';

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
  created_at: string;
  updated_at: string;
}

/** Map a raw API record to the frontend Campaign shape */
export function mapCampaign(r: CampaignRecord): Campaign {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    type: r.type,
    status: r.status,
    goalAmount: r.goal_amount ?? 0,
    raisedAmount: r.raised_amount ?? 0,
    donorCount: r.donor_count ?? 0,
    startDate: r.start_date,
    endDate: r.end_date,
    imageUrl: r.image_url,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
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
}

export interface UpdateCampaignInput extends Partial<CreateCampaignInput> {
  slug?: string;
}

export interface CampaignListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: CampaignStatus;
}
