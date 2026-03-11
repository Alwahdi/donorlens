import { useMutation, useQueryClient } from '@tanstack/react-query';
import { emailPreferencesApi, publicEmailPreferencesApi } from '../api/email-preferences.js';
import { emailPreferencesKeys } from './useEmailPreferencesQuery.js';
import type {
  UpdateEmailPreferenceInput,
  PublicUpdateEmailPreferenceInput,
} from '../types/email-preferences.js';

export function useEmailPreferencesMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: emailPreferencesKeys.all });
  }

  const removeSuppression = useMutation({
    mutationFn: (email: string) => emailPreferencesApi.removeSuppression(email),
    onSuccess: invalidate,
  });

  const updatePreferences = useMutation({
    mutationFn: ({ email, data }: { email: string; data: UpdateEmailPreferenceInput }) =>
      emailPreferencesApi.updatePreferences(email, data),
    onSuccess: invalidate,
  });

  return { removeSuppression, updatePreferences };
}

export function usePublicEmailPreferencesMutations(token: string | null) {
  const queryClient = useQueryClient();

  const updatePreferences = useMutation({
    mutationFn: (data: PublicUpdateEmailPreferenceInput) =>
      publicEmailPreferencesApi.updatePreferences(token!, data),
    onSuccess: () => {
      if (token) {
        queryClient.invalidateQueries({
          queryKey: emailPreferencesKeys.public(token),
        });
      }
    },
  });

  return { updatePreferences };
}
