import { useQuery } from '@tanstack/react-query';
import { ssoApi } from '../api/sso';

export function useSSOConfigQuery() {
  return useQuery({
    queryKey: ['sso', 'config'],
    queryFn: () => ssoApi.getConfig(),
  });
}

export function useSSOConfigListQuery() {
  return useQuery({
    queryKey: ['sso', 'configs'],
    queryFn: () => ssoApi.listConfigs(),
  });
}
