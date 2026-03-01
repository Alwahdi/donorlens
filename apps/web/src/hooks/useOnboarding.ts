/**
 * Onboarding React Query Hooks
 *
 * Manages server state for the org onboarding wizard.
 * Each step mutation auto-updates the cached status on success.
 */

'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  onboardingApi,
  type OrgProfilePayload,
  type NonprofitDetailsPayload,
  type AddressPayload,
  type LeadershipPayload,
} from '../api/onboarding';

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------
export const onboardingKeys = {
  all: ['onboarding'] as const,
  status: () => [...onboardingKeys.all, 'status'] as const,
  verification: () => [...onboardingKeys.all, 'verification'] as const,
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/** Fetch current onboarding progress + verification status */
export function useOnboardingStatus() {
  return useQuery({
    queryKey: onboardingKeys.status(),
    queryFn: () => onboardingApi.getStatus().then((res) => res.data),
    retry: false,
    staleTime: 30 * 1000, // 30 seconds
  });
}

/** Fetch detailed verification record */
export function useVerificationRecord() {
  return useQuery({
    queryKey: onboardingKeys.verification(),
    queryFn: () => onboardingApi.getVerification().then((res) => res.data),
    retry: false,
    staleTime: 60 * 1000,
  });
}

// ---------------------------------------------------------------------------
// Step mutations — each updates the cached onboarding status
// ---------------------------------------------------------------------------

function useStepMutation<TData>(
  mutationFn: (data: TData) => Promise<{ data: any }>,
  stepName: string,
  onSuccessCallback?: (status: any) => void
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (response) => {
      queryClient.setQueryData(onboardingKeys.status(), response.data);
      toast.success(`${stepName} saved`);
      onSuccessCallback?.(response.data);
    },
    onError: (error: Error) => {
      toast.error(error.message || `Failed to save ${stepName.toLowerCase()}`);
    },
  });
}

/** Step 1 — Org profile */
export function useSaveOrgProfile(onSuccess?: (status: any) => void) {
  return useStepMutation(
    (data: OrgProfilePayload) => onboardingApi.saveOrgProfile(data),
    'Organization profile',
    onSuccess
  );
}

/** Step 2 — Nonprofit details */
export function useSaveNonprofitDetails(onSuccess?: (status: any) => void) {
  return useStepMutation(
    (data: NonprofitDetailsPayload) => onboardingApi.saveNonprofitDetails(data),
    'Nonprofit details',
    onSuccess
  );
}

/** Step 3 — Address */
export function useSaveAddress(onSuccess?: (status: any) => void) {
  return useStepMutation(
    (data: AddressPayload) => onboardingApi.saveAddress(data),
    'Address',
    onSuccess
  );
}

/** Step 4 — Leadership */
export function useSaveLeadership(onSuccess?: (status: any) => void) {
  return useStepMutation(
    (data: LeadershipPayload) => onboardingApi.saveLeadership(data),
    'Leadership information',
    onSuccess
  );
}

/** Step 5 — Submit for verification */
export function useSubmitForVerification() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () =>
      onboardingApi.submit({
        termsAccepted: true,
        privacyAccepted: true,
        attestOrganizationLegitimate: true,
      }),
    onSuccess: (response) => {
      queryClient.setQueryData(onboardingKeys.status(), response.data);
      // Invalidate the current user query so the dashboard reflects the new status
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success(
        'Verification submitted! Our team will review your application within 1-2 business days.'
      );
      router.push('/onboarding/pending');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to submit for verification');
    },
  });
}
