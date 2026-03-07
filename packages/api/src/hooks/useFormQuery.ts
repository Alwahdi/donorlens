import { useQuery } from '@tanstack/react-query';
import { formApi } from '../api/forms.js';
import type { Form, FormFilters, FormAnalytics, FormSubmission, FormEmbedCode } from '../types/forms.js';

export const formKeys = {
  all: ['forms'] as const,
  lists: () => [...formKeys.all, 'list'] as const,
  list: (filters: FormFilters) => [...formKeys.lists(), filters] as const,
  details: () => [...formKeys.all, 'detail'] as const,
  detail: (id: string) => [...formKeys.details(), id] as const,
  analytics: (id: string) => [...formKeys.all, 'analytics', id] as const,
  submissions: (id: string) => [...formKeys.all, 'submissions', id] as const,
  embed: (id: string) => [...formKeys.all, 'embed', id] as const,
};

export function useFormListQuery(filters: FormFilters = {}) {
  return useQuery<Form[]>({
    queryKey: formKeys.list(filters),
    queryFn: () => formApi.list(filters),
    staleTime: 60_000,
  });
}

export function useFormQuery(id: string) {
  return useQuery<Form>({
    queryKey: formKeys.detail(id),
    queryFn: () => formApi.getById(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useFormAnalyticsQuery(id: string) {
  return useQuery<FormAnalytics>({
    queryKey: formKeys.analytics(id),
    queryFn: () => formApi.getAnalytics(id),
    enabled: !!id,
    staleTime: 120_000,
  });
}

export function useFormSubmissionsQuery(id: string, page = 1) {
  return useQuery<FormSubmission[]>({
    queryKey: [...formKeys.submissions(id), page],
    queryFn: () => formApi.getSubmissions(id, page),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useFormEmbedQuery(id: string) {
  return useQuery<FormEmbedCode>({
    queryKey: formKeys.embed(id),
    queryFn: () => formApi.getEmbedCode(id),
    enabled: !!id,
    staleTime: Infinity,
  });
}
