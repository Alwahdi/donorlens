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
import { useState, useCallback } from 'react';
import {
  onboardingApi,
  type OrgProfilePayload,
  type NonprofitDetailsPayload,
  type AddressPayload,
  type LeadershipPayload,
  type EINVerificationResult,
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

// ---------------------------------------------------------------------------
// EIN verification — imperative hook (not a mutation, no cache invalidation needed)
// ---------------------------------------------------------------------------

/**
 * Provides an imperative `verify(ein, orgName?)` function.
 * Manages its own local state — no query cache involvement.
 */
export function useVerifyEIN() {
  const [result, setResult] = useState<EINVerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(async (ein: string, orgName?: string) => {
    setIsVerifying(true);
    setError(null);
    setResult(null);
    try {
      const res = await onboardingApi.verifyEIN(ein, orgName);
      setResult(res.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'EIN lookup failed');
    } finally {
      setIsVerifying(false);
    }
  }, []);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setIsVerifying(false);
  }, []);

  return { verify, result, isVerifying, error, reset };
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
