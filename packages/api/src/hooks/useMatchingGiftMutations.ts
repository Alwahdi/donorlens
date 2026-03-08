import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matchingGiftApi } from '../api/matching-gifts.js';
import { matchingGiftKeys } from './useMatchingGiftQuery.js';
import type { CreateMatchRequestInput, UpdateMatchStatusInput, RecordMatchReceivedInput, CreateCompanyInput, UpdateCompanyInput } from '../types/matching-gifts.js';

export function useMatchingGiftMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: matchingGiftKeys.all });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  }

  const create = useMutation({
    mutationFn: (data: CreateMatchRequestInput) => matchingGiftApi.create(data),
    onSuccess: invalidate,
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMatchStatusInput }) =>
      matchingGiftApi.updateStatus(id, data),
    onSuccess: invalidate,
  });

  const recordReceived = useMutation({
    mutationFn: ({ id, data }: { id: string; data: RecordMatchReceivedInput }) =>
      matchingGiftApi.recordReceived(id, data),
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const createCompany = useMutation({
    mutationFn: (data: CreateCompanyInput) => matchingGiftApi.createCompany(data),
    onSuccess: invalidate,
  });

  const updateCompany = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCompanyInput }) =>
      matchingGiftApi.updateCompany(id, data),
    onSuccess: invalidate,
  });

  return { create, updateStatus, recordReceived, createCompany, updateCompany };
}
