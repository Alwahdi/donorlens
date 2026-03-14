/**
 * Public Campaign API Client
 *
 * Unauthenticated client for publicly shared campaigns.
 * No auth token required — uses plain fetch.
 */

import { API_BASE_URL } from '../client';

export interface PublicCampaignDonationTier {
  name: string;
  amount: number;
  description?: string;
  emoji?: string;
}

export interface PublicCampaign {
  id: string;
  name: string;
  slug: string;
  description?: string;
  goalAmount?: number;
  raisedAmount?: number;
  donorCount?: number;
  status: 'active';
  startDate?: string;
  endDate?: string;
  imageUrl?: string;
  donationTiers?: PublicCampaignDonationTier[] | null;
  organizationId: string;
  // Branding resolved by the API
  branding?: Record<string, unknown>;
}

async function publicRequest<T>(endpoint: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!response.ok) {
    let error: any;
    try {
      error = await response.json();
    } catch {
      error = {};
    }
    const message = error?.error?.message || `Request failed with status ${response.status}`;
    const err = new Error(message) as any;
    err.status = response.status;
    err.code = error?.error?.code;
    throw err;
  }

  const data = await response.json();
  if (data && typeof data === 'object' && 'data' in data) {
    return data.data as T;
  }
  return data;
}

export const publicCampaignApi = {
  getBySlug(orgSlug: string, slug: string) {
    return publicRequest<PublicCampaign>(`/public/campaigns/${orgSlug}/${slug}`);
  },
};
