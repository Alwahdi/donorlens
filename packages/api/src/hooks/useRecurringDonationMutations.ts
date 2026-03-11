import { useMutation, useQueryClient } from '@tanstack/react-query';
import { recurringDonationApi } from '../api/recurring-donations.js';
import { recurringDonationKeys } from './useRecurringDonationQuery.js';
import type {
  CreateRecurringDonationInput,
  SendSetupEmailInput,
} from '../types/recurring-donations.js';

export function useRecurringDonationMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: recurringDonationKeys.all });
    queryClient.invalidateQueries({ queryKey: ['donations'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  }

  const create = useMutation({
    mutationFn: (input: CreateRecurringDonationInput) => recurringDonationApi.create(input),
    onSuccess: invalidate,
  });

  const retryPayment = useMutation({
    mutationFn: (id: string) => recurringDonationApi.retryPayment(id),
    onSuccess: invalidate,
  });

  const pause = useMutation({
    mutationFn: ({ id, resumeAt }: { id: string; resumeAt?: string }) =>
      recurringDonationApi.pause(id, resumeAt),
    onSuccess: invalidate,
  });

  const resume = useMutation({
    mutationFn: (id: string) => recurringDonationApi.resume(id),
    onSuccess: invalidate,
  });

  const cancel = useMutation({
    mutationFn: ({ id, reason, immediate }: { id: string; reason?: string; immediate?: boolean }) =>
      recurringDonationApi.cancel(id, reason, immediate),
    onSuccess: invalidate,
  });

  const generatePortalLink = useMutation({
    mutationFn: (id: string) => recurringDonationApi.generatePortalLink(id),
  });

  const sendSetupEmail = useMutation({
    mutationFn: ({ id, ...input }: { id: string } & SendSetupEmailInput) =>
      recurringDonationApi.sendSetupEmail(id, input),
  });

  return { create, retryPayment, pause, resume, cancel, generatePortalLink, sendSetupEmail };
}
