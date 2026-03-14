import type { HttpClient } from '../client.js';
import type {
  Contact,
  CreateContactInput,
  UpdateContactInput,
  ContactListParams,
  PaginatedResponse,
} from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

export class ContactsResource {
  constructor(private readonly client: HttpClient) {}

  async list(
    params?: ContactListParams,
    signal?: AbortSignal
  ): Promise<PaginatedResponse<Contact>> {
    const query: Record<string, string | number | boolean | undefined> = {
      page: params?.page,
      limit: params?.limit,
      search: params?.search,
      donorStatus: params?.donorStatus,
      tag: params?.tag,
    };
    const { data } = await this.client.get<PaginatedResponse<Contact>>(
      '/api/contacts',
      query,
      signal
    );
    return data;
  }

  async get(id: string, signal?: AbortSignal): Promise<Contact> {
    const { data } = await this.client.get<SuccessResponse<Contact>>(
      `/api/contacts/${id}`,
      undefined,
      signal
    );
    return data.data;
  }

  async create(input: CreateContactInput, signal?: AbortSignal): Promise<Contact> {
    const { data } = await this.client.post<SuccessResponse<Contact>>(
      '/api/contacts',
      input,
      signal
    );
    return data.data;
  }

  async update(id: string, input: UpdateContactInput, signal?: AbortSignal): Promise<Contact> {
    const { data } = await this.client.put<SuccessResponse<Contact>>(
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
