import { useMutation, useQueryClient } from '@tanstack/react-query';
import { complianceApi } from '../api/compliance.js';
import { complianceKeys } from './useComplianceQuery.js';
import type { UpdateConsentInput, UpsertRetentionPolicyInput } from '../types/compliance.js';

export function useComplianceMutations() {
  const queryClient = useQueryClient();

  function invalidateDataRequests() {
    queryClient.invalidateQueries({ queryKey: complianceKeys.dataRequests() });
  }

  function invalidateRetention() {
    queryClient.invalidateQueries({ queryKey: complianceKeys.retentionPolicies() });
  }

  const createExport = useMutation({
    mutationFn: (contactId: string) => complianceApi.createExportRequest(contactId),
    onSuccess: invalidateDataRequests,
  });

  const createErasure = useMutation({
    mutationFn: (contactId: string) => complianceApi.createErasureRequest(contactId),
    onSuccess: invalidateDataRequests,
  });

  const updateConsent = useMutation({
    mutationFn: (input: UpdateConsentInput) => complianceApi.updateConsent(input),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: complianceKeys.consents(variables.contactId),
      });
    },
  });

  const upsertRetentionPolicy = useMutation({
    mutationFn: (input: UpsertRetentionPolicyInput) => complianceApi.upsertRetentionPolicy(input),
    onSuccess: invalidateRetention,
  });

  return { createExport, createErasure, updateConsent, upsertRetentionPolicy };
}
