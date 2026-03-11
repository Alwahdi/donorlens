import { apiClient } from '../client.js';
import type {
  WebhookEndpoint,
  WebhookDelivery,
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookTestResult,
} from '../types/webhooks.js';

const BASE = '/api/webhooks';

export const webhookApi = {
  async list(): Promise<WebhookEndpoint[]> {
    const data = await apiClient.get<WebhookEndpoint[]>(BASE);
    return Array.isArray(data) ? data : [];
  },

  async getById(id: string): Promise<WebhookEndpoint> {
    return apiClient.get<WebhookEndpoint>(`${BASE}/${id}`);
  },

  create(data: CreateWebhookInput): Promise<WebhookEndpoint> {
    return apiClient.post<WebhookEndpoint>(BASE, data);
  },

  update(id: string, data: UpdateWebhookInput): Promise<WebhookEndpoint> {
    return apiClient.patch<WebhookEndpoint>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  async listDeliveries(endpointId: string): Promise<WebhookDelivery[]> {
    const data = await apiClient.get<WebhookDelivery[]>(`${BASE}/${endpointId}/deliveries`);
    return Array.isArray(data) ? data : [];
  },

  retryDelivery(endpointId: string, deliveryId: string): Promise<WebhookDelivery> {
    return apiClient.post<WebhookDelivery>(
      `${BASE}/${endpointId}/deliveries/${deliveryId}/retry`,
      {}
    );
  },

  testWebhook(endpointId: string): Promise<WebhookTestResult> {
    return apiClient.post<WebhookTestResult>(`${BASE}/${endpointId}/test`, {});
  },
};
