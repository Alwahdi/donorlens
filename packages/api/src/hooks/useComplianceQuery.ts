import { useQuery } from '@tanstack/react-query';
import { complianceApi } from '../api/compliance.js';
import type { DataRequest, ConsentRecord, DataRetentionPolicy } from '../types/compliance.js';

export const complianceKeys = {
  all: ['compliance'] as const,
  dataRequests: () => [...complianceKeys.all, 'data-requests'] as const,
  dataRequestList: (params: { limit?: number; offset?: number }) =>
    [...complianceKeys.dataRequests(), params] as const,
  dataRequest: (id: string) => [...complianceKeys.dataRequests(), id] as const,
  consents: (contactId: string) => [...complianceKeys.all, 'consent', contactId] as const,
  retentionPolicies: () => [...complianceKeys.all, 'retention-policies'] as const,
};

export function useDataRequestListQuery(params: { limit?: number; offset?: number } = {}) {
  return useQuery<DataRequest[]>({
    queryKey: complianceKeys.dataRequestList(params),
    queryFn: () => complianceApi.listDataRequests(params),
    staleTime: 30_000,
  });
}

export function useDataRequestQuery(id: string) {
  return useQuery<DataRequest>({
    queryKey: complianceKeys.dataRequest(id),
    queryFn: () => complianceApi.getDataRequest(id),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useContactConsentsQuery(contactId: string | undefined) {
  return useQuery<ConsentRecord[]>({
    queryKey: complianceKeys.consents(contactId!),
    queryFn: () => complianceApi.getConsentsForContact(contactId!),
    enabled: !!contactId,
    staleTime: 30_000,
  });
}

export function useRetentionPoliciesQuery() {
  return useQuery<DataRetentionPolicy[]>({
    queryKey: complianceKeys.retentionPolicies(),
    queryFn: () => complianceApi.getRetentionPolicies(),
    staleTime: 60_000,
  });
}
