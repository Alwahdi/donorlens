import type { HttpClient } from '../client.js';
import type {
  Donation,
  CreateDonationInput,
  UpdateDonationInput,
  DonationListFilters,
} from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class DonationsResource {
  constructor(private readonly client: HttpClient) {}

  async list(
    filters?: DonationListFilters,
    signal?: AbortSignal
  ): Promise<PaginatedResponse<Donation>> {
    const params: Record<string, string | number | boolean | undefined> = {
      page: filters?.page,
      limit: filters?.limit,
      search: filters?.search,
      contactId: filters?.contactId,
      campaignId: filters?.campaignId,
      isRecurring: filters?.isRecurring,
      status: filters?.status,
      from: filters?.from,
      to: filters?.to,
    };
    const { data } = await this.client.get<PaginatedResponse<Donation>>(
      '/api/donations',
      params,
      signal
    );
    return data;
  }

  async get(id: string, signal?: AbortSignal): Promise<Donation> {
    const { data } = await this.client.get<SuccessResponse<Donation>>(
      `/api/donations/${id}`,
      undefined,
      signal
    );
    return data.data;
  }

  async create(input: CreateDonationInput, signal?: AbortSignal): Promise<Donation> {
    const { data } = await this.client.post<SuccessResponse<Donation>>(
      '/api/donations',
      input,
      signal
    );
    return data.data;
  }

  async update(id: string, input: UpdateDonationInput, signal?: AbortSignal): Promise<Donation> {
    const { data } = await this.client.put<SuccessResponse<Donation>>(
      `/api/donations/${id}`,
      input,
      signal
    );
    return data.data;
  }

  async delete(id: string, signal?: AbortSignal): Promise<void> {
    await this.client.delete(`/api/donations/${id}`, signal);
  }
}
