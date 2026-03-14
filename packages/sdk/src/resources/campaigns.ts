import type { HttpClient } from '../client.js';
import type { Campaign, CampaignListParams, PaginatedResponse } from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

export class CampaignsResource {
  constructor(private readonly client: HttpClient) {}

  async list(
    params?: CampaignListParams,
    signal?: AbortSignal
  ): Promise<PaginatedResponse<Campaign>> {
    const query: Record<string, string | number | boolean | undefined> = {
      page: params?.page,
      limit: params?.limit,
      search: params?.search,
      status: params?.status,
      type: params?.type,
      sortBy: params?.sortBy,
      sortOrder: params?.sortOrder,
    };
    const { data } = await this.client.get<PaginatedResponse<Campaign>>(
      '/api/campaigns',
      query,
      signal
    );
    return data;
  }

  async get(id: string, signal?: AbortSignal): Promise<Campaign> {
    const { data } = await this.client.get<SuccessResponse<Campaign>>(
      `/api/campaigns/${id}`,
      undefined,
      signal
    );
    return data.data;
  }
}
