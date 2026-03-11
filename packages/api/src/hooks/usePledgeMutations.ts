import { useMutation, useQueryClient } from '@tanstack/react-query';
import { pledgeApi } from '../api/pledges.js';
import { pledgeKeys } from './usePledgeQuery.js';
import type {
  CreatePledgeInput,
  UpdatePledgeInput,
  RecordPledgePaymentInput,
} from '../types/pledges.js';

export function usePledgeMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: pledgeKeys.all });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  }

  const create = useMutation({
    mutationFn: (data: CreatePledgeInput) => pledgeApi.create(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePledgeInput }) =>
      pledgeApi.update(id, data),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: string) => pledgeApi.delete(id),
    onSuccess: invalidate,
  });

  const recordPayment = useMutation({
    mutationFn: ({ id, data }: { id: string; data: RecordPledgePaymentInput }) =>
      pledgeApi.recordPayment(id, data),
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      queryClient.invalidateQueries({ queryKey: ['donors'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });

  const generatePortalLink = useMutation({
    mutationFn: (id: string) => pledgeApi.generatePortalLink(id),
  });

  return { create, update, remove, recordPayment, generatePortalLink };
}
