import type { HttpClient } from '../client.js';
import type {
  Donation,
  CreateDonationInput,
  DonationListParams,
  PaginatedResponse,
} from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

export class DonationsResource {
  constructor(private readonly client: HttpClient) {}

  async list(
    params?: DonationListParams,
    signal?: AbortSignal
  ): Promise<PaginatedResponse<Donation>> {
    const query: Record<string, string | number | boolean | undefined> = {
      page: params?.page,
      limit: params?.limit,
      search: params?.search,
      contactId: params?.contactId,
      campaignId: params?.campaignId,
      isRecurring: params?.isRecurring,
      status: params?.status,
      from: params?.from,
      to: params?.to,
    };
    const { data } = await this.client.get<PaginatedResponse<Donation>>(
      '/api/donations',
      query,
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
}
