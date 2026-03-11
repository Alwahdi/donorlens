import type { HttpClient } from '../client.js';
import type {
  Donor,
  CreateDonorInput,
  UpdateDonorInput,
  DonorListFilters,
  DonorListResponse,
} from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

export class ContactsResource {
  constructor(private readonly client: HttpClient) {}

  async list(filters?: DonorListFilters, signal?: AbortSignal): Promise<DonorListResponse> {
    const params: Record<string, string | number | boolean | undefined> = {
      page: filters?.page,
      limit: filters?.limit,
      search: filters?.search,
      donorStatus: filters?.donorStatus,
      tag: filters?.tag,
    };
    const { data } = await this.client.get<DonorListResponse>('/api/contacts', params, signal);
    return data;
  }

  async get(id: string, signal?: AbortSignal): Promise<Donor> {
    const { data } = await this.client.get<SuccessResponse<Donor>>(
      `/api/contacts/${id}`,
      undefined,
      signal
    );
    return data.data;
  }

  async create(input: CreateDonorInput, signal?: AbortSignal): Promise<Donor> {
    const { data } = await this.client.post<SuccessResponse<Donor>>('/api/contacts', input, signal);
    return data.data;
  }

  async update(id: string, input: UpdateDonorInput, signal?: AbortSignal): Promise<Donor> {
    const { data } = await this.client.put<SuccessResponse<Donor>>(
      `/api/contacts/${id}`,
      input,
      signal
    );
    return data.data;
  }

  async delete(id: string, signal?: AbortSignal): Promise<void> {
    await this.client.delete(`/api/contacts/${id}`, signal);
  }
}
