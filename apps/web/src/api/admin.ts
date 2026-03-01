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

// ---------------------------------------------------------------------------
// API methods
// ---------------------------------------------------------------------------

export const adminApi = {
  getStats: (): Promise<{ data: PlatformStats }> =>
    fetchWithCredentials('/api/admin/stats'),

  getOrganizations: (params?: { page?: number; limit?: number; status?: string; search?: string }): Promise<{ data: AdminOrganization[]; meta: PaginationMeta }> =>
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

  getUsers: (params?: { page?: number; limit?: number; search?: string }): Promise<{ data: AdminUser[]; meta: PaginationMeta }> =>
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

  getAuditLogs: (params?: { page?: number; limit?: number; action?: string; targetType?: string }): Promise<{ data: AuditLogEntry[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/audit-logs${buildQueryString(params)}`),

  getSystemHealth: (): Promise<{ data: any }> =>
    fetchWithCredentials('/api/admin/system/health'),

  getVerificationQueue: (params?: { status?: string; page?: number; limit?: number }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/verifications${buildQueryString(params)}`),

  reviewVerification: (orgId: string, data: { action: string; rejectionReason?: string; notes?: string }): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/verifications/${orgId}/review`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateOrganization: (id: string, data: Record<string, string>): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/organizations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getDonations: (params?: { page?: number; limit?: number; organizationId?: string; status?: string; minAmount?: number; maxAmount?: number; startDate?: string; endDate?: string }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/donations${buildQueryString(params)}`),

  getDonation: (id: string): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/donations/${id}`),

  getEvents: (params?: { page?: number; limit?: number; organizationId?: string; status?: string; startDate?: string; endDate?: string }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/events${buildQueryString(params)}`),

  getEvent: (id: string): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/admin/events/${id}`),

  getContacts: (params?: { page?: number; limit?: number; organizationId?: string; donorStatus?: string; search?: string }): Promise<{ data: any[]; meta: PaginationMeta }> =>
    fetchWithCredentials(`/api/admin/contacts${buildQueryString(params)}`),

  updateOrgMemberRole: (orgId: string, userId: string, role: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/organizations/${orgId}/members/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

  removeOrgMember: (orgId: string, userId: string): Promise<{ data: { message: string } }> =>
    fetchWithCredentials(`/api/admin/organizations/${orgId}/members/${userId}`, {
      method: 'DELETE',
    }),
};
