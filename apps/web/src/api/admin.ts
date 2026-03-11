/**
 * Admin API Client
 *
 * Type-safe HTTP client for the super-admin platform endpoints.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

async function fetchWithCredentials<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {
    ...(method !== 'DELETE' || options?.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options?.headers as Record<string, string>),
  };

  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;
  }

  const url = new URL(`${API_BASE_URL}${endpoint}`);

  const response = await fetch(url.toString(), {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: 'Request failed',
      message: response.statusText,
    }));
    throw new Error(error.message || error.error?.message || error.error || 'Request failed');
  }

  return response.json();
}

function buildQueryString(params?: Record<string, unknown>): string {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null);
  if (entries.length === 0) return '';
  return '?' + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PlatformStats {
  totalOrganizations: number;
  activeOrganizations: number;
  pendingVerifications: number;
  totalUsers: number;
  totalDonations: number;
  donationVolume: number;
  mrr: number;
  platformFees: number;
}

export interface AdminOrganization {
  id: string;
  name: string;
  verificationStatus: string;
  memberCount: number;
  totalDonations: number;
  donationVolume: number;
  stripeConnected: boolean;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
  organizations: { id: string; name: string; role: string }[];
  isPlatformAdmin: boolean;
}

export interface AuditLogEntry {
  id: string;
  adminUserId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SupportStats {
  openTickets: number;
  inProgressTickets: number;
  resolvedToday: number;
  activeChats: number;
}

export interface SupportTicket {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assigned_to: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TicketMessage {
  id: string;
  ticket_id: string;
  user_id: string;
  message: string;
  is_admin_reply: boolean;
  created_at: string;
}

export interface ChatSession {
  id: string;
  organization_id: string;
  user_id: string;
  status: string;
  started_at: string;
  ended_at: string | null;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  message: string;
  is_admin_message: boolean;
  created_at: string;
}

export interface EmailTemplate {
  id: string;
  key: string;
  name: string;
  subject: string;
  body_html: string;
  body_text: string;
  variables: string[];
  is_default: boolean;
  updated_by: string | null;
  updated_at: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'critical';
  target: 'all' | 'admins' | 'org_owners';
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// API methods
// ---------------------------------------------------------------------------

export const adminApi = {
  getStats: (): Promise<{ data: PlatformStats }> => fetchWithCredentials('/api/admin/stats'),

  getOrganizations: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<{ data: AdminOrganization[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/organizations${buildQueryString(params)}`),

  getOrganization: (id: string): Promise<{ data: AdminOrganization }> =>
    fetchWithCredentials(`/api/admin/organizations/${id}`),

  suspendOrganization: (id: string, reason: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/organizations/${id}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  unsuspendOrganization: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/organizations/${id}/unsuspend`, {
      method: 'POST',
    }),

  getUsers: (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<{ data: AdminUser[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/users${buildQueryString(params)}`),

  getUser: (id: string): Promise<{ data: AdminUser }> =>
    fetchWithCredentials(`/api/admin/users/${id}`),

  disableUser: (id: string, reason: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/users/${id}/disable`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  enableUser: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/users/${id}/enable`, {
      method: 'POST',
    }),

  grantPlatformAdmin: (userId: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/users/${userId}/grant-admin`, {
      method: 'POST',
    }),

  revokePlatformAdmin: (userId: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/users/${userId}/revoke-admin`, {
      method: 'POST',
    }),

  getRevenue: (params?: { period?: string }): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/revenue${buildQueryString(params)}`),

  getAuditLogs: (params?: {
    page?: number;
    limit?: number;
    action?: string;
    targetType?: string;
  }): Promise<{ data: AuditLogEntry[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/audit-logs${buildQueryString(params)}`),

  getSystemHealth: (): Promise<{ data: any }> => fetchWithCredentials('/api/admin/system/health'),

  getVerificationQueue: (params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/verifications${buildQueryString(params)}`),

  reviewVerification: (
    orgId: string,
    data: { action: string; rejectionReason?: string; notes?: string }
  ): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/verifications/${orgId}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateOrganization: (id: string, data: Record<string, string>): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/organizations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getDonations: (params?: {
    page?: number;
    limit?: number;
    organizationId?: string;
    status?: string;
    minAmount?: number;
    maxAmount?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/donations${buildQueryString(params)}`),

  getDonation: (id: string): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/donations/${id}`),

  getEvents: (params?: {
    page?: number;
    limit?: number;
    organizationId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/events${buildQueryString(params)}`),

  getEvent: (id: string): Promise<{ data: any }> => fetchWithCredentials(`/api/admin/events/${id}`),

  getContacts: (params?: {
    page?: number;
    limit?: number;
    organizationId?: string;
    donorStatus?: string;
    search?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/contacts${buildQueryString(params)}`),

  updateOrgMemberRole: (
    orgId: string,
    userId: string,
    role: string
  ): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/organizations/${orgId}/members/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

  removeOrgMember: (orgId: string, userId: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/organizations/${orgId}/members/${userId}`, {
      method: 'DELETE',
    }),

  getEarlyAccessRequests: (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<{ data: { id: string; email: string; createdAt: string }[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/early-access${buildQueryString(params)}`),

  deleteEarlyAccessRequest: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/early-access/${id}`, { method: 'DELETE' }),

  // Support
  getSupportStats: (): Promise<{ data: SupportStats }> =>
    fetchWithCredentials('/api/admin/support/stats'),

  getSupportTickets: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    priority?: string;
    search?: string;
  }): Promise<{ data: { tickets: SupportTicket[]; pagination: PaginationMeta } }> =>
    fetchWithCredentials(`/api/admin/support/tickets${buildQueryString(params)}`),

  getSupportTicket: (
    id: string
  ): Promise<{ data: { ticket: SupportTicket; messages: TicketMessage[] } }> =>
    fetchWithCredentials(`/api/admin/support/tickets/${id}`),

  updateSupportTicket: (
    id: string,
    data: { status?: string; priority?: string; assigned_to?: string | null }
  ): Promise<{ data: SupportTicket }> =>
    fetchWithCredentials(`/api/admin/support/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  replySupportTicket: (id: string, message: string): Promise<{ data: TicketMessage }> =>
    fetchWithCredentials(`/api/admin/support/tickets/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  getChatSessions: (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<{ data: { sessions: ChatSession[] } }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions${buildQueryString(params)}`),

  getChatSession: (
    id: string
  ): Promise<{ data: { session: ChatSession; messages: ChatMessage[] } }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions/${id}`),

  sendChatMessage: (id: string, message: string): Promise<{ data: ChatMessage }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  endChatSession: (id: string): Promise<{ data: ChatSession }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions/${id}/end`, {
      method: 'POST',
    }),

  // Campaigns
  getCampaigns: (params?: {
    page?: number;
    limit?: number;
    organizationId?: string;
    status?: string;
    search?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/campaigns${buildQueryString(params)}`),

  getCampaign: (id: string): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/campaigns/${id}`),

  // Workflows
  getWorkflows: (params?: {
    page?: number;
    limit?: number;
    organizationId?: string;
    status?: string;
    triggerType?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/workflows${buildQueryString(params)}`),

  getWorkflow: (id: string): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/workflows/${id}`),

  disableWorkflow: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/workflows/${id}/disable`, { method: 'POST' }),

  enableWorkflow: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/workflows/${id}/enable`, { method: 'POST' }),

  // Forms
  getForms: (params?: {
    page?: number;
    limit?: number;
    organizationId?: string;
    status?: string;
    type?: string;
    search?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/forms${buildQueryString(params)}`),

  getForm: (id: string): Promise<{ data: any }> => fetchWithCredentials(`/api/admin/forms/${id}`),

  // Finance / Stripe
  getStripeAccounts: (params?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/stripe/accounts${buildQueryString(params)}`),

  getStripeStats: (): Promise<{
    data: { total: number; active: number; pendingOnboarding: number; restricted: number };
  }> => fetchWithCredentials('/api/admin/stripe/stats'),

  getFinanceFees: (): Promise<{ data: { monthly: any[]; totals: any } }> =>
    fetchWithCredentials('/api/admin/finance/fees'),

  getFinanceTopOrgs: (params?: { limit?: number }): Promise<{ data: any[] }> =>
    fetchWithCredentials(`/api/admin/finance/top-orgs${buildQueryString(params)}`),

  adminRefund: (
    id: string,
    data?: { amount?: number; reason?: string }
  ): Promise<{ data: { message: string; refundAmount: number } }> =>
    fetchWithCredentials(`/api/admin/donations/${id}/refund`, {
      method: 'POST',
      body: JSON.stringify(data ?? {}),
    }),

  getSubscriptions: (params?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/subscriptions${buildQueryString(params)}`),

  // Settings
  getSettings: (): Promise<{
    data: Record<string, { value: any; description: string; updatedAt: string }>;
  }> => fetchWithCredentials('/api/admin/settings'),

  updateSettings: (data: Record<string, unknown>): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Feature Flags
  getFeatureFlags: (): Promise<{ data: any[] }> => fetchWithCredentials('/api/admin/feature-flags'),

  updateFeatureFlag: (key: string, enabled: boolean): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/feature-flags/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }),

  getFeatureFlagOrgs: (key: string): Promise<{ data: any[] }> =>
    fetchWithCredentials(`/api/admin/feature-flags/${key}/orgs`),

  setFeatureFlagOrg: (
    key: string,
    orgId: string,
    enabled: boolean
  ): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/feature-flags/${key}/orgs/${orgId}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }),

  removeFeatureFlagOrg: (key: string, orgId: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/feature-flags/${key}/orgs/${orgId}`, { method: 'DELETE' }),

  // Monitoring
  getMonitoringRequests: (): Promise<{
    data: {
      uptime: number;
      memory: { heapUsed: number; heapTotal: number; rss: number; external: number };
    };
  }> => fetchWithCredentials('/api/admin/monitoring/requests'),

  getMonitoringDatabase: (): Promise<{
    data: {
      tables: any[];
      migrations: any[];
      connections: { total: number; active: number; idle: number };
      sizes: any[];
      pool: { totalCount: number; idleCount: number; waitingCount: number };
    };
  }> => fetchWithCredentials('/api/admin/monitoring/database'),

  getMonitoringWebhooks: (): Promise<{
    data: {
      endpoints: any[];
      recentDeliveries: any[];
      stats24h: { total: number; successful: number; failed: number; avg_response_time: number };
    };
  }> => fetchWithCredentials('/api/admin/monitoring/webhooks'),

  // Email Templates
  getEmailTemplates: (): Promise<{ data: EmailTemplate[] }> =>
    fetchWithCredentials('/api/admin/email-templates'),

  getEmailTemplate: (key: string): Promise<{ data: EmailTemplate }> =>
    fetchWithCredentials(`/api/admin/email-templates/${key}`),

  updateEmailTemplate: (
    key: string,
    data: { subject: string; body_html: string; body_text: string }
  ): Promise<{ data: EmailTemplate }> =>
    fetchWithCredentials(`/api/admin/email-templates/${key}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  resetEmailTemplate: (key: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/email-templates/${key}/reset`, { method: 'POST' }),

  // Announcements
  getAnnouncements: (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<{ data: Announcement[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/announcements${buildQueryString(params)}`),

  createAnnouncement: (data: {
    title: string;
    content: string;
    type?: string;
    target?: string;
    status?: string;
  }): Promise<{ data: Announcement }> =>
    fetchWithCredentials('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateAnnouncement: (
    id: string,
    data: Partial<{ title: string; content: string; type: string; target: string; status: string }>
  ): Promise<{ data: Announcement }> =>
    fetchWithCredentials(`/api/admin/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteAnnouncement: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/announcements/${id}`, { method: 'DELETE' }),

  publishAnnouncement: (id: string): Promise<{ data: Announcement }> =>
    fetchWithCredentials(`/api/admin/announcements/${id}/publish`, { method: 'POST' }),

  // Security — Sessions
  getSecuritySessions: (params?: { limit?: number; offset?: number }): Promise<{ data: any[] }> =>
    fetchWithCredentials(`/api/admin/security/sessions${buildQueryString(params)}`),

  // Security — API Keys
  getApiKeys: (params?: { limit?: number; offset?: number }): Promise<{ data: any[] }> =>
    fetchWithCredentials(`/api/admin/api-keys${buildQueryString(params)}`),

  revokeApiKey: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/api-keys/${id}/revoke`, { method: 'POST' }),

  // Compliance
  getComplianceRequests: (params?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: any[] }> =>
    fetchWithCredentials(`/api/admin/compliance/requests${buildQueryString(params)}`),

  approveComplianceRequest: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/compliance/requests/${id}/approve`, { method: 'POST' }),

  completeComplianceRequest: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/compliance/requests/${id}/complete`, { method: 'POST' }),

  rejectComplianceRequest: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/compliance/requests/${id}/reject`, { method: 'POST' }),

  getComplianceStats: (): Promise<{ data: Record<string, number> }> =>
    fetchWithCredentials('/api/admin/compliance/stats'),

  // User Management
  impersonateUser: (
    userId: string
  ): Promise<{
    data: {
      message: string;
      impersonatedUser: { id: string; email: string };
      impersonatedBy: string;
    };
  }> => fetchWithCredentials(`/api/admin/impersonate/${userId}`, { method: 'POST' }),

  stopImpersonation: (): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/admin/impersonate/stop', { method: 'POST' }),

  bulkDisableUsers: (userIds: string[], reason?: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/admin/users/bulk-disable', {
      method: 'POST',
      body: JSON.stringify({ userIds, reason }),
    }),

  bulkEnableUsers: (userIds: string[]): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/admin/users/bulk-enable', {
      method: 'POST',
      body: JSON.stringify({ userIds }),
    }),

  exportUsers: (): Promise<Blob> => {
    const url = `${API_BASE_URL}/api/admin/users/export`;
    return fetch(url, { credentials: 'include' }).then((res) => {
      if (!res.ok) throw new Error('Export failed');
      return res.blob();
    });
  },

  // Invitations
  getInvitations: (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/invitations${buildQueryString(params)}`),

  revokeInvitation: (id: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/invitations/${id}/revoke`, { method: 'POST' }),

  // Analytics
  getAnalytics: (): Promise<{ data: any }> => fetchWithCredentials('/api/admin/analytics'),

  getBenchmarks: (): Promise<{ data: any[] }> => fetchWithCredentials('/api/admin/benchmarks'),

  getJobs: (): Promise<{ data: { jobs: any[]; stats: any[] } }> =>
    fetchWithCredentials('/api/admin/jobs'),

  // Admin Org Creation
  createOrganization: (data: {
    name: string;
    ownerEmail: string;
    type?: string;
    skipVerification?: boolean;
  }): Promise<{ data: { id: string; name: string; message: string } }> =>
    fetchWithCredentials('/api/admin/organizations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Monitoring — Email Stats
  getMonitoringEmailStats: (): Promise<{ data: { stats: any; recentEmails: any[] } }> =>
    fetchWithCredentials('/api/admin/monitoring/email-stats'),

  // Monitoring — Rate Limits
  getMonitoringRateLimits: (): Promise<{
    data: { config: any[]; violations: any[]; summary: any };
  }> => fetchWithCredentials('/api/admin/monitoring/rate-limits'),

  // Monitoring — Errors
  getMonitoringErrors: (): Promise<{
    data: { summary: any; errorGroups: any[]; recentErrors: any[] };
  }> => fetchWithCredentials('/api/admin/monitoring/errors'),

  // Monitoring — Jobs
  getMonitoringJobs: (): Promise<{ data: { stats: any[]; recentJobs: any[]; queue: any } }> =>
    fetchWithCredentials('/api/admin/monitoring/jobs'),

  // Notification Templates
  getNotificationTemplates: (): Promise<{ data: any[] }> =>
    fetchWithCredentials('/api/admin/notification-templates'),

  // Quotas
  getQuotas: (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<{ data: { organizations: any[]; meta: PaginationMeta } }> =>
    fetchWithCredentials(`/api/admin/quotas${buildQueryString(params)}`),

  updateQuota: (
    orgId: string,
    data: Record<string, number>
  ): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/quotas/${orgId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Data Migrations
  mergeOrganizations: (data: {
    sourceOrgId: string;
    targetOrgId: string;
    deleteSource?: boolean;
  }): Promise<{ data: { message: string; recordsMoved: Record<string, number> } }> =>
    fetchWithCredentials('/api/admin/migrations/merge-orgs', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  transferDonors: (data: {
    sourceOrgId: string;
    targetOrgId: string;
    donorIds: string[];
  }): Promise<{ data: { message: string; transferredCount: number } }> =>
    fetchWithCredentials('/api/admin/migrations/transfer-donors', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Notifications
  broadcastNotification: (data: {
    title: string;
    message: string;
    category?: string;
    actionUrl?: string;
    targetOrgId?: string;
  }): Promise<{ data: { success: boolean; targetCount: number | string } }> =>
    fetchWithCredentials('/api/admin/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getNotificationAnalytics: (params?: {
    from?: string;
    to?: string;
    orgId?: string;
  }): Promise<{
    data: {
      period: { from: string; to: string };
      total: number;
      totalRead: number;
      totalUnread: number;
      readRate: number;
      byCategory: Array<{ category: string; count: number }>;
    };
  }> => fetchWithCredentials(`/api/admin/notifications/analytics${buildQueryString(params)}`),

  getAdminNotifications: (params?: {
    page?: number;
    limit?: number;
    orgId?: string;
    category?: string;
    userId?: string;
  }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/notifications${buildQueryString(params)}`),
};
