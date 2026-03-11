import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ssoApi, type SSOConfigInput } from '../api/sso';

export function useSSOMutations() {
  const qc = useQueryClient();

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['sso'] });
  };

  const create = useMutation({
    mutationFn: (data: SSOConfigInput) => ssoApi.createConfig(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<SSOConfigInput> }) =>
      ssoApi.updateConfig(id, data),
    onSuccess: invalidate,
  });

  const save = useMutation({
    mutationFn: (data: SSOConfigInput) => ssoApi.saveConfig(data),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id?: string) => ssoApi.deleteConfig(id),
    onSuccess: invalidate,
  });

  const testConnection = useMutation({
    mutationFn: (id: string) => ssoApi.testConnection(id),
  });

  return { create, update, save, remove, testConnection };
}
