import { useQuery } from '@tanstack/react-query';
import { emailPreferencesApi, publicEmailPreferencesApi } from '../api/email-preferences.js';
import type {
  EmailSuppression,
  EmailPreference,
  PublicEmailPreference,
} from '../types/email-preferences.js';

export const emailPreferencesKeys = {
  all: ['email-preferences'] as const,
  suppressions: () => [...emailPreferencesKeys.all, 'suppressions'] as const,
  preferences: (email: string) => [...emailPreferencesKeys.all, 'prefs', email] as const,
  public: (token: string) => [...emailPreferencesKeys.all, 'public', token] as const,
};

export function useEmailSuppressionListQuery() {
  return useQuery<EmailSuppression[]>({
    queryKey: emailPreferencesKeys.suppressions(),
    queryFn: () => emailPreferencesApi.listSuppressions(),
    staleTime: 60 * 1000,
  });
}

export function useEmailPreferencesQuery(email: string) {
  return useQuery<EmailPreference & { token: string }>({
    queryKey: emailPreferencesKeys.preferences(email),
    queryFn: () => emailPreferencesApi.getPreferences(email),
    enabled: !!email,
    staleTime: 60 * 1000,
  });
}

export function usePublicEmailPreferencesQuery(token: string | null) {
  return useQuery<PublicEmailPreference>({
    queryKey: emailPreferencesKeys.public(token ?? ''),
    queryFn: () => publicEmailPreferencesApi.getPreferences(token!),
    enabled: !!token,
    staleTime: 60 * 1000,
    retry: false,
  });
}
