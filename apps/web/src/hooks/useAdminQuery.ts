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
  earlyAccess: (params?: Parameters<typeof adminApi.getEarlyAccessRequests>[0]) =>
    [...adminKeys.all, 'early-access', params] as const,
  supportStats: () => [...adminKeys.all, 'support', 'stats'] as const,
  supportTickets: (params?: Parameters<typeof adminApi.getSupportTickets>[0]) =>
    [...adminKeys.all, 'support', 'tickets', params] as const,
  supportTicket: (id: string) => [...adminKeys.all, 'support', 'tickets', id] as const,
  chatSessions: (params?: Parameters<typeof adminApi.getChatSessions>[0]) =>
    [...adminKeys.all, 'support', 'chat', params] as const,
  chatSession: (id: string) => [...adminKeys.all, 'support', 'chat', id] as const,
  campaigns: (params?: Parameters<typeof adminApi.getCampaigns>[0]) =>
    [...adminKeys.all, 'campaigns', params] as const,
  workflows: (params?: Parameters<typeof adminApi.getWorkflows>[0]) =>
    [...adminKeys.all, 'workflows', params] as const,
  forms: (params?: Parameters<typeof adminApi.getForms>[0]) =>
    [...adminKeys.all, 'forms', params] as const,
  stripeAccounts: (params?: Parameters<typeof adminApi.getStripeAccounts>[0]) =>
    [...adminKeys.all, 'stripe', 'accounts', params] as const,
  stripeStats: () => [...adminKeys.all, 'stripe', 'stats'] as const,
  financeFees: () => [...adminKeys.all, 'finance', 'fees'] as const,
  financeTopOrgs: () => [...adminKeys.all, 'finance', 'top-orgs'] as const,
  subscriptions: (params?: Parameters<typeof adminApi.getSubscriptions>[0]) =>
    [...adminKeys.all, 'subscriptions', params] as const,
  settings: () => [...adminKeys.all, 'settings'] as const,
  featureFlags: () => [...adminKeys.all, 'feature-flags'] as const,
  featureFlagOrgs: (key: string) => [...adminKeys.all, 'feature-flags', key, 'orgs'] as const,
  monitoringRequests: () => [...adminKeys.all, 'monitoring', 'requests'] as const,
  monitoringDatabase: () => [...adminKeys.all, 'monitoring', 'database'] as const,
  monitoringWebhooks: () => [...adminKeys.all, 'monitoring', 'webhooks'] as const,
  emailTemplates: () => [...adminKeys.all, 'email-templates'] as const,
  emailTemplate: (key: string) => [...adminKeys.all, 'email-templates', key] as const,
  announcements: (params?: Parameters<typeof adminApi.getAnnouncements>[0]) =>
    [...adminKeys.all, 'announcements', params] as const,
  securitySessions: () => [...adminKeys.all, 'security', 'sessions'] as const,
  apiKeys: () => [...adminKeys.all, 'security', 'api-keys'] as const,
  complianceRequests: (params?: { status?: string }) =>
    [...adminKeys.all, 'compliance', 'requests', params] as const,
  complianceStats: () => [...adminKeys.all, 'compliance', 'stats'] as const,
  invitations: (params?: { page?: number; limit?: number; status?: string }) =>
    [...adminKeys.all, 'invitations', params] as const,
  analytics: () => [...adminKeys.all, 'analytics'] as const,
  benchmarks: () => [...adminKeys.all, 'benchmarks'] as const,
  jobs: () => [...adminKeys.all, 'jobs'] as const,
  monitoringEmailStats: () => [...adminKeys.all, 'monitoring', 'email-stats'] as const,
  monitoringRateLimits: () => [...adminKeys.all, 'monitoring', 'rate-limits'] as const,
  monitoringErrors: () => [...adminKeys.all, 'monitoring', 'errors'] as const,
  monitoringJobs: () => [...adminKeys.all, 'monitoring', 'jobs'] as const,
  notificationTemplates: () => [...adminKeys.all, 'notification-templates'] as const,
  quotas: (params?: { page?: number; limit?: number; search?: string }) =>
    [...adminKeys.all, 'quotas', params] as const,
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

export function useAdminEarlyAccess(
  params?: Parameters<typeof adminApi.getEarlyAccessRequests>[0]
) {
  return useQuery({
    queryKey: adminKeys.earlyAccess(params),
    queryFn: () => adminApi.getEarlyAccessRequests(params),
  });
}

export function useDeleteEarlyAccessRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.deleteEarlyAccessRequest(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'early-access'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete request'),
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

// Finance hooks
export function useAdminStripeAccounts(params?: Parameters<typeof adminApi.getStripeAccounts>[0]) {
  return useQuery({
    queryKey: adminKeys.stripeAccounts(params),
    queryFn: () => adminApi.getStripeAccounts(params),
  });
}

export function useAdminStripeStats() {
  return useQuery({
    queryKey: adminKeys.stripeStats(),
    queryFn: () => adminApi.getStripeStats().then((res) => res.data),
  });
}

export function useAdminFinanceFees() {
  return useQuery({
    queryKey: adminKeys.financeFees(),
    queryFn: () => adminApi.getFinanceFees().then((res) => res.data),
  });
}

export function useAdminFinanceTopOrgs() {
  return useQuery({
    queryKey: adminKeys.financeTopOrgs(),
    queryFn: () => adminApi.getFinanceTopOrgs().then((res) => res.data),
  });
}

export function useAdminSubscriptions(params?: Parameters<typeof adminApi.getSubscriptions>[0]) {
  return useQuery({
    queryKey: adminKeys.subscriptions(params),
    queryFn: () => adminApi.getSubscriptions(params),
  });
}

export function useAdminRefund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data?: { amount?: number; reason?: string } }) =>
      adminApi.adminRefund(id, data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'donations'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Refund failed'),
  });
}

// Campaigns, Workflows, Forms hooks
export function useAdminCampaigns(params?: Parameters<typeof adminApi.getCampaigns>[0]) {
  return useQuery({
    queryKey: adminKeys.campaigns(params),
    queryFn: () => adminApi.getCampaigns(params),
  });
}

export function useAdminWorkflows(params?: Parameters<typeof adminApi.getWorkflows>[0]) {
  return useQuery({
    queryKey: adminKeys.workflows(params),
    queryFn: () => adminApi.getWorkflows(params),
  });
}

export function useAdminForms(params?: Parameters<typeof adminApi.getForms>[0]) {
  return useQuery({
    queryKey: adminKeys.forms(params),
    queryFn: () => adminApi.getForms(params),
  });
}

export function useToggleWorkflow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enable }: { id: string; enable: boolean }) =>
      enable ? adminApi.enableWorkflow(id) : adminApi.disableWorkflow(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'workflows'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update workflow'),
  });
}

// Support hooks
export function useAdminSupportStats() {
  return useQuery({
    queryKey: adminKeys.supportStats(),
    queryFn: () => adminApi.getSupportStats().then((res) => res.data),
    refetchInterval: 30000,
  });
}

export function useAdminSupportTickets(params?: Parameters<typeof adminApi.getSupportTickets>[0]) {
  return useQuery({
    queryKey: adminKeys.supportTickets(params),
    queryFn: () => adminApi.getSupportTickets(params).then((res) => res.data),
  });
}

export function useAdminSupportTicket(id: string) {
  return useQuery({
    queryKey: adminKeys.supportTicket(id),
    queryFn: () => adminApi.getSupportTicket(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useAdminChatSessions(params?: Parameters<typeof adminApi.getChatSessions>[0]) {
  return useQuery({
    queryKey: adminKeys.chatSessions(params),
    queryFn: () => adminApi.getChatSessions(params).then((res) => res.data),
  });
}

export function useAdminChatSession(id: string) {
  return useQuery({
    queryKey: adminKeys.chatSession(id),
    queryFn: () => adminApi.getChatSession(id).then((res) => res.data),
    enabled: !!id,
  });
}

export function useUpdateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Parameters<typeof adminApi.updateSupportTicket>[1];
    }) => adminApi.updateSupportTicket(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.supportTicket(variables.id) });
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'support', 'tickets'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.supportStats() });
      toast.success('Ticket updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update ticket'),
  });
}

export function useReplySupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      adminApi.replySupportTicket(id, message),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.supportTicket(variables.id) });
      toast.success('Reply sent');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to send reply'),
  });
}

export function useSendChatMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) =>
      adminApi.sendChatMessage(id, message),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.chatSession(variables.id) });
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to send message'),
  });
}

export function useEndChatSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.endChatSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'support', 'chat'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.supportStats() });
      toast.success('Chat session ended');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to end session'),
  });
}

// Feature Flags
export function useAdminFeatureFlags() {
  return useQuery({
    queryKey: adminKeys.featureFlags(),
    queryFn: () => adminApi.getFeatureFlags().then((res) => res.data),
  });
}

export function useAdminFeatureFlagOrgs(key: string) {
  return useQuery({
    queryKey: adminKeys.featureFlagOrgs(key),
    queryFn: () => adminApi.getFeatureFlagOrgs(key).then((res) => res.data),
    enabled: !!key,
  });
}

export function useToggleFeatureFlag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      adminApi.updateFeatureFlag(key, enabled),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.featureFlags() });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update feature flag'),
  });
}

export function useSetFeatureFlagOrg() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, orgId, enabled }: { key: string; orgId: string; enabled: boolean }) =>
      adminApi.setFeatureFlagOrg(key, orgId, enabled),
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.featureFlagOrgs(variables.key) });
      queryClient.invalidateQueries({ queryKey: adminKeys.featureFlags() });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to set override'),
  });
}

export function useRemoveFeatureFlagOrg() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, orgId }: { key: string; orgId: string }) =>
      adminApi.removeFeatureFlagOrg(key, orgId),
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.featureFlagOrgs(variables.key) });
      queryClient.invalidateQueries({ queryKey: adminKeys.featureFlags() });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to remove override'),
  });
}

// Monitoring
export function useMonitoringRequests() {
  return useQuery({
    queryKey: adminKeys.monitoringRequests(),
    queryFn: () => adminApi.getMonitoringRequests().then((res) => res.data),
    refetchInterval: 15000,
  });
}

export function useMonitoringDatabase() {
  return useQuery({
    queryKey: adminKeys.monitoringDatabase(),
    queryFn: () => adminApi.getMonitoringDatabase().then((res) => res.data),
    refetchInterval: 30000,
  });
}

export function useMonitoringWebhooks() {
  return useQuery({
    queryKey: adminKeys.monitoringWebhooks(),
    queryFn: () => adminApi.getMonitoringWebhooks().then((res) => res.data),
    refetchInterval: 30000,
  });
}

// Settings
export function useAdminSettings() {
  return useQuery({
    queryKey: adminKeys.settings(),
    queryFn: () => adminApi.getSettings().then((res) => res.data),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => adminApi.updateSettings(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings() });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update settings'),
  });
}

// Security — Sessions
export function useSecuritySessions() {
  return useQuery({
    queryKey: adminKeys.securitySessions(),
    queryFn: () => adminApi.getSecuritySessions().then((res) => res.data),
    refetchInterval: 30000,
  });
}

// Security — API Keys
export function useAdminApiKeys() {
  return useQuery({
    queryKey: adminKeys.apiKeys(),
    queryFn: () => adminApi.getApiKeys().then((res) => res.data),
  });
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.revokeApiKey(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys() });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to revoke API key'),
  });
}

// Compliance
export function useComplianceRequests(params?: { status?: string }) {
  return useQuery({
    queryKey: adminKeys.complianceRequests(params),
    queryFn: () => adminApi.getComplianceRequests(params).then((res) => res.data),
  });
}

export function useComplianceStats() {
  return useQuery({
    queryKey: adminKeys.complianceStats(),
    queryFn: () => adminApi.getComplianceStats().then((res) => res.data),
    refetchInterval: 30000,
  });
}

export function useApproveComplianceRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.approveComplianceRequest(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'compliance'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to approve request'),
  });
}

export function useCompleteComplianceRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.completeComplianceRequest(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'compliance'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to complete request'),
  });
}

export function useRejectComplianceRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.rejectComplianceRequest(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'compliance'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to reject request'),
  });
}

// Email Templates
export function useAdminEmailTemplates() {
  return useQuery({
    queryKey: adminKeys.emailTemplates(),
    queryFn: () => adminApi.getEmailTemplates().then((res) => res.data),
  });
}

export function useAdminEmailTemplate(key: string) {
  return useQuery({
    queryKey: adminKeys.emailTemplate(key),
    queryFn: () => adminApi.getEmailTemplate(key).then((res) => res.data),
    enabled: !!key,
  });
}

export function useUpdateEmailTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      key,
      data,
    }: {
      key: string;
      data: { subject: string; body_html: string; body_text: string };
    }) => adminApi.updateEmailTemplate(key, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.emailTemplates() });
      queryClient.invalidateQueries({ queryKey: adminKeys.emailTemplate(variables.key) });
      toast.success('Template updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update template'),
  });
}

export function useResetEmailTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => adminApi.resetEmailTemplate(key),
    onSuccess: (res, key) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.emailTemplates() });
      queryClient.invalidateQueries({ queryKey: adminKeys.emailTemplate(key) });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to reset template'),
  });
}

// Announcements
export function useAdminAnnouncements(params?: Parameters<typeof adminApi.getAnnouncements>[0]) {
  return useQuery({
    queryKey: adminKeys.announcements(params),
    queryFn: () => adminApi.getAnnouncements(params),
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof adminApi.createAnnouncement>[0]) =>
      adminApi.createAnnouncement(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'announcements'] });
      toast.success('Announcement created');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to create announcement'),
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Parameters<typeof adminApi.updateAnnouncement>[1];
    }) => adminApi.updateAnnouncement(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'announcements'] });
      toast.success('Announcement updated');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update announcement'),
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.deleteAnnouncement(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'announcements'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to delete announcement'),
  });
}

export function usePublishAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.publishAnnouncement(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'announcements'] });
      toast.success('Announcement published');
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to publish announcement'),
  });
}

// User Management
export function useImpersonateUser() {
  return useMutation({
    mutationFn: (userId: string) => adminApi.impersonateUser(userId),
    onSuccess: (res) => {
      toast.success(`Now impersonating ${res.data.impersonatedUser.email}`);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to impersonate user'),
  });
}

export function useStopImpersonation() {
  return useMutation({
    mutationFn: () => adminApi.stopImpersonation(),
    onSuccess: (res) => toast.success(res.data.message),
    onError: (err: Error) => toast.error(err.message || 'Failed to stop impersonation'),
  });
}

export function useBulkDisableUsers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userIds, reason }: { userIds: string[]; reason?: string }) =>
      adminApi.bulkDisableUsers(userIds, reason),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'users'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Bulk disable failed'),
  });
}

export function useBulkEnableUsers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userIds: string[]) => adminApi.bulkEnableUsers(userIds),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'users'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Bulk enable failed'),
  });
}

// Invitations
export function useAdminInvitations(params?: { page?: number; limit?: number; status?: string }) {
  return useQuery({
    queryKey: adminKeys.invitations(params),
    queryFn: () => adminApi.getInvitations(params),
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.revokeInvitation(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'invitations'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to revoke invitation'),
  });
}

// Analytics
export function useAdminAnalytics() {
  return useQuery({
    queryKey: adminKeys.analytics(),
    queryFn: () => adminApi.getAnalytics().then((res) => res.data),
    refetchInterval: 60000,
  });
}

export function useAdminBenchmarks() {
  return useQuery({
    queryKey: adminKeys.benchmarks(),
    queryFn: () => adminApi.getBenchmarks().then((res) => res.data),
  });
}

export function useAdminJobs() {
  return useQuery({
    queryKey: adminKeys.jobs(),
    queryFn: () => adminApi.getJobs().then((res) => res.data),
    refetchInterval: 15000,
  });
}

// Monitoring — Email Stats
export function useMonitoringEmailStats() {
  return useQuery({
    queryKey: adminKeys.monitoringEmailStats(),
    queryFn: () => adminApi.getMonitoringEmailStats().then((res) => res.data),
    refetchInterval: 30000,
  });
}

// Monitoring — Rate Limits
export function useMonitoringRateLimits() {
  return useQuery({
    queryKey: adminKeys.monitoringRateLimits(),
    queryFn: () => adminApi.getMonitoringRateLimits().then((res) => res.data),
    refetchInterval: 30000,
  });
}

// Monitoring — Errors
export function useMonitoringErrors() {
  return useQuery({
    queryKey: adminKeys.monitoringErrors(),
    queryFn: () => adminApi.getMonitoringErrors().then((res) => res.data),
    refetchInterval: 30000,
  });
}

// Monitoring — Jobs
export function useMonitoringJobs() {
  return useQuery({
    queryKey: adminKeys.monitoringJobs(),
    queryFn: () => adminApi.getMonitoringJobs().then((res) => res.data),
    refetchInterval: 15000,
  });
}

// Notification Templates
export function useNotificationTemplates() {
  return useQuery({
    queryKey: adminKeys.notificationTemplates(),
    queryFn: () => adminApi.getNotificationTemplates().then((res) => res.data),
  });
}

// Quotas
export function useAdminQuotas(params?: { page?: number; limit?: number; search?: string }) {
  return useQuery({
    queryKey: adminKeys.quotas(params),
    queryFn: () => adminApi.getQuotas(params).then((res) => res.data),
  });
}

export function useUpdateQuota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, data }: { orgId: string; data: Record<string, number> }) =>
      adminApi.updateQuota(orgId, data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'quotas'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to update quotas'),
  });
}

// Data Migrations
export function useMergeOrganizations() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { sourceOrgId: string; targetOrgId: string; deleteSource?: boolean }) =>
      adminApi.mergeOrganizations(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'organizations'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to merge organizations'),
  });
}

export function useTransferDonors() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { sourceOrgId: string; targetOrgId: string; donorIds: string[] }) =>
      adminApi.transferDonors(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'organizations'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to transfer donors'),
  });
}

// Admin Org Creation
export function useCreateOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      name: string;
      ownerEmail: string;
      type?: string;
      skipVerification?: boolean;
    }) => adminApi.createOrganization(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'organizations'] });
      toast.success(res.data.message);
    },
    onError: (err: Error) => toast.error(err.message || 'Failed to create organization'),
  });
}
