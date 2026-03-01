'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminApi } from '@/api/admin';

export const adminKeys = {
  all: ['admin'] as const,
  stats: () => [...adminKeys.all, 'stats'] as const,
  organizations: (params?: Parameters<typeof adminApi.getOrganizations>[0]) =>
    [...adminKeys.all, 'organizations', params] as const,
  organization: (id: string) => [...adminKeys.all, 'organizations', id] as const,
  users: (params?: Parameters<typeof adminApi.getUsers>[0]) =>
    [...adminKeys.all, 'users', params] as const,
  user: (id: string) => [...adminKeys.all, 'users', id] as const,
  revenue: (params?: Parameters<typeof adminApi.getRevenue>[0]) =>
    [...adminKeys.all, 'revenue', params] as const,
  auditLogs: (params?: Parameters<typeof adminApi.getAuditLogs>[0]) =>
    [...adminKeys.all, 'audit-logs', params] as const,
  systemHealth: () => [...adminKeys.all, 'system', 'health'] as const,
  verifications: (params?: Parameters<typeof adminApi.getVerificationQueue>[0]) =>
    [...adminKeys.all, 'verifications', params] as const,
  donations: (params?: Parameters<typeof adminApi.getDonations>[0]) =>
    [...adminKeys.all, 'donations', params] as const,
  events: (params?: Parameters<typeof adminApi.getEvents>[0]) =>
    [...adminKeys.all, 'events', params] as const,
  contacts: (params?: Parameters<typeof adminApi.getContacts>[0]) =>
    [...adminKeys.all, 'contacts', params] as const,
};

export function useAdminStats() {
  return useQuery({
    queryKey: adminKeys.stats(),
    queryFn: () => adminApi.getStats().then((res) => res.data),
    refetchInterval: 30000,
  });
}

export function useAdminOrganizations(params?: Parameters<typeof adminApi.getOrganizations>[0]) {
  return useQuery({
    queryKey: adminKeys.organizations(params),
    queryFn: () => adminApi.getOrganizations(params),
  });
}

export function useAdminOrganization(id: string) {
  return useQuery({
    queryKey: adminKeys.organization(id),
    queryFn: () => adminApi.getOrganization(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useAdminUsers(params?: Parameters<typeof adminApi.getUsers>[0]) {
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => adminApi.getUsers(params),
  });
}

export function useAdminRevenue(params?: Parameters<typeof adminApi.getRevenue>[0]) {
  return useQuery({
    queryKey: adminKeys.revenue(params),
    queryFn: () => adminApi.getRevenue(params).then((res) => res.data),
  });
}

export function useAdminAuditLogs(params?: Parameters<typeof adminApi.getAuditLogs>[0]) {
  return useQuery({
    queryKey: adminKeys.auditLogs(params),
    queryFn: () => adminApi.getAuditLogs(params),
  });
}

export function useAdminSystemHealth() {
  return useQuery({
    queryKey: adminKeys.systemHealth(),
    queryFn: () => adminApi.getSystemHealth().then((res) => res.data),
    refetchInterval: 15000,
  });
}

export function useVerificationQueue(params?: Parameters<typeof adminApi.getVerificationQueue>[0]) {
  return useQuery({
    queryKey: adminKeys.verifications(params),
    queryFn: () => adminApi.getVerificationQueue(params),
  });
}

export function useAdminUser(id: string) {
  return useQuery({
    queryKey: adminKeys.user(id),
    queryFn: () => adminApi.getUser(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useAdminDonations(params?: Parameters<typeof adminApi.getDonations>[0]) {
  return useQuery({
    queryKey: adminKeys.donations(params),
    queryFn: () => adminApi.getDonations(params),
  });
}

export function useAdminEvents(params?: Parameters<typeof adminApi.getEvents>[0]) {
  return useQuery({
    queryKey: adminKeys.events(params),
    queryFn: () => adminApi.getEvents(params),
  });
}

export function useAdminContacts(params?: Parameters<typeof adminApi.getContacts>[0]) {
  return useQuery({
    queryKey: adminKeys.contacts(params),
    queryFn: () => adminApi.getContacts(params),
  });
}

export function useUpdateOrgMemberRole(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      adminApi.updateOrgMemberRole(orgId, userId, role),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organization(orgId) });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update member role'),
  });
}

export function useRemoveOrgMember(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminApi.removeOrgMember(orgId, userId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organization(orgId) });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to remove member'),
  });
}
