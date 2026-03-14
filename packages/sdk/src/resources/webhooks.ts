import type { HttpClient } from '../client.js';
import type {
  WebhookEndpoint,
  CreateWebhookInput,
  UpdateWebhookInput,
  PaginatedResponse,
} from '../types.js';

interface SuccessResponse<T> {
  data: T;
}

export class WebhooksResource {
  constructor(private readonly client: HttpClient) {}

  async list(
    params?: { page?: number; limit?: number },
    signal?: AbortSignal
  ): Promise<PaginatedResponse<WebhookEndpoint>> {
    const query: Record<string, string | number | boolean | undefined> = {
      page: params?.page,
      limit: params?.limit,
    };
    const { data } = await this.client.get<PaginatedResponse<WebhookEndpoint>>(
      '/api/webhooks',
      query,
      signal
    );
    return data;
  }

  async create(input: CreateWebhookInput, signal?: AbortSignal): Promise<WebhookEndpoint> {
    const { data } = await this.client.post<SuccessResponse<WebhookEndpoint>>(
      '/api/webhooks',
      input,
      signal
    );
    return data.data;
  }

  async update(
    id: string,
    input: UpdateWebhookInput,
    signal?: AbortSignal
  ): Promise<WebhookEndpoint> {
    const { data } = await this.client.put<SuccessResponse<WebhookEndpoint>>(
      `/api/webhooks/${id}`,
      input,
      signal
    );
    return data.data;
  }

  async delete(id: string, signal?: AbortSignal): Promise<void> {
    await this.client.delete(`/api/webhooks/${id}`, signal);
  }
}
