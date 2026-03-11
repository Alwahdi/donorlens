import { useMutation, useQueryClient } from '@tanstack/react-query';
import { webhookApi } from '../api/webhooks';
import type { CreateWebhookInput, UpdateWebhookInput } from '../types/webhooks';

export function useWebhookMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () => {
    queryClient.invalidateQueries({ queryKey: ['webhooks', 'list'] });
  };

  const invalidateEndpoint = (id: string) => {
    queryClient.invalidateQueries({ queryKey: ['webhooks', 'detail', id] });
    queryClient.invalidateQueries({ queryKey: ['webhooks', 'deliveries', id] });
  };

  const create = useMutation({
    mutationFn: (data: CreateWebhookInput) => webhookApi.create(data),
    onSuccess: invalidateList,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateWebhookInput }) =>
      webhookApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateList();
      invalidateEndpoint(vars.id);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => webhookApi.delete(id),
    onSuccess: invalidateList,
  });

  const retryDelivery = useMutation({
    mutationFn: ({ endpointId, deliveryId }: { endpointId: string; deliveryId: string }) =>
      webhookApi.retryDelivery(endpointId, deliveryId),
    onSuccess: (_, vars) => {
      invalidateEndpoint(vars.endpointId);
    },
  });

  const test = useMutation({
    mutationFn: (endpointId: string) => webhookApi.testWebhook(endpointId),
  });

  return { create, update, remove, retryDelivery, test };
}
