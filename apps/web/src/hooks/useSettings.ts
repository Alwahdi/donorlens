'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  settingsApi,
  type UpdateOrgPayload,
  type InviteMemberPayload,
  type ChangePasswordPayload,
  type UpdateProfilePayload,
} from '../api/settings';

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------
export const settingsKeys = {
  all: ['settings'] as const,
  org: (id: string) => [...settingsKeys.all, 'org', id] as const,
  members: () => [...settingsKeys.all, 'members'] as const,
};

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function useOrgQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: settingsKeys.org(orgId ?? ''),
    queryFn: () => settingsApi.getOrg(orgId!).then((r) => r.data),
    enabled: !!orgId,
    staleTime: 30_000,
  });
}

export function useMembersQuery() {
  return useQuery({
    queryKey: settingsKeys.members(),
    queryFn: () => settingsApi.listMembers().then((r) => r.data),
    staleTime: 30_000,
  });
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export function useUpdateOrg(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateOrgPayload) => settingsApi.updateOrg(orgId!, data),
    onSuccess: (res) => {
      queryClient.setQueryData(settingsKeys.org(orgId!), res.data);
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Organization updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update organization'),
  });
}

export function useDeleteOrg(orgId: string | undefined) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => settingsApi.deleteOrg(orgId!),
    onSuccess: () => {
      queryClient.clear();
      toast.success('Organization deleted');
      router.push('/login');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete organization'),
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: InviteMemberPayload) => settingsApi.inviteMember(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.members() });
      toast.success('Member invited');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to invite member'),
  });
}

export function useUpdateMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      settingsApi.updateMemberRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.members() });
      toast.success('Role updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update role'),
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => settingsApi.removeMember(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.members() });
      toast.success('Member removed');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to remove member'),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordPayload) => settingsApi.changePassword(data),
    onSuccess: (res) => toast.success(res.data.message),
    onError: (err: Error) => toast.error(err.message || 'Failed to change password'),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateProfilePayload) => settingsApi.updateProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Profile updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update profile'),
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () => settingsApi.resendVerification(),
    onSuccess: (res) => toast.success(res.data.message),
    onError: (err: Error) => toast.error(err.message || 'Failed to send verification email'),
  });
}
