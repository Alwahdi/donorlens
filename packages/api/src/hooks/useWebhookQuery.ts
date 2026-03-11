import { useQuery } from '@tanstack/react-query';
import { webhookApi } from '../api/webhooks';
import type { WebhookEndpoint, WebhookDelivery } from '../types/webhooks';

export function useWebhookListQuery() {
  return useQuery<WebhookEndpoint[]>({
    queryKey: ['webhooks', 'list'],
    queryFn: () => webhookApi.list(),
    staleTime: 60 * 1000,
  });
}

export function useWebhookQuery(id: string) {
  return useQuery<WebhookEndpoint>({
    queryKey: ['webhooks', 'detail', id],
    queryFn: () => webhookApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useWebhookDeliveriesQuery(endpointId: string) {
  return useQuery<WebhookDelivery[]>({
    queryKey: ['webhooks', 'deliveries', endpointId],
    queryFn: () => webhookApi.listDeliveries(endpointId),
    enabled: !!endpointId,
    staleTime: 30 * 1000,
  });
}
