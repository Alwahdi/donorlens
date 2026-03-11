import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiKeyApi } from '../api/api-keys';
import { apiKeyKeys } from './useApiKeyQuery';
import type { CreateApiKeyInput } from '../types/api-keys';

export function useApiKeyMutations() {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (input: CreateApiKeyInput) => apiKeyApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: apiKeyKeys.all });
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => apiKeyApi.revoke(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: apiKeyKeys.all });
    },
  });

  const rotate = useMutation({
    mutationFn: (id: string) => apiKeyApi.rotate(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: apiKeyKeys.all });
    },
  });

  return { create, revoke, rotate };
}
