/**
 * Public Campaign API Client
 *
 * Unauthenticated client for publicly shared campaigns.
 * No auth token required — uses plain fetch.
 */

import { API_BASE_URL } from '../client';

export interface PublicCampaign {
  id: string;
  name: string;
  slug: string;
  description?: string;
  goal_amount?: number;
  raised_amount?: number;
  donor_count?: number;
  status: 'active';
  start_date?: string;
  end_date?: string;
  image_url?: string;
  organization_id: string;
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
  getBySlug(slug: string) {
    return publicRequest<PublicCampaign>(`/public/campaigns/${slug}`);
  },
};
