const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

async function fetchWithCredentials<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string>),
  };

  if (options?.body) {
    headers['Content-Type'] = 'application/json';
  }

  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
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

  const text = await response.text();
  return text ? JSON.parse(text) : ({} as T);
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OrgMember {
  id: string;
  user_id: string;
  role: string;
  joined_at: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
}

export interface OrgProfile {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  missionStatement: string | null;
}

export interface UpdateOrgPayload {
  name?: string;
  slug?: string;
  email?: string;
  phone?: string;
  website?: string;
}

export interface InviteMemberPayload {
  email: string;
  role: 'admin' | 'member' | 'viewer';
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfilePayload {
  name?: string;
}

// ---------------------------------------------------------------------------
// API methods
// ---------------------------------------------------------------------------

export const settingsApi = {
  getOrg: (orgId: string): Promise<{ data: OrgProfile }> =>
    fetchWithCredentials(`/api/organizations/${orgId}`),

  updateOrg: (orgId: string, data: UpdateOrgPayload): Promise<{ data: OrgProfile }> =>
    fetchWithCredentials(`/api/organizations/${orgId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteOrg: (orgId: string): Promise<void> =>
    fetchWithCredentials(`/api/organizations/${orgId}`, { method: 'DELETE' }),

  listMembers: (): Promise<{ data: OrgMember[] }> =>
    fetchWithCredentials('/api/organizations/members'),

  inviteMember: (data: InviteMemberPayload): Promise<{ data: any }> =>
    fetchWithCredentials('/api/organizations/members/invite', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateMemberRole: (userId: string, role: string): Promise<{ data: any }> =>
    fetchWithCredentials(`/api/organizations/members/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

  removeMember: (userId: string): Promise<void> =>
    fetchWithCredentials(`/api/organizations/members/${userId}`, { method: 'DELETE' }),

  changePassword: (data: ChangePasswordPayload): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateProfile: (data: UpdateProfilePayload): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  resendVerification: (): Promise<{ data: { message: string } }> =>
    fetchWithCredentials('/api/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getMfaStatus: (): Promise<{ data: { mfaEnabled: boolean } }> =>
    fetchWithCredentials('/api/auth/mfa/status'),

  checkSlug: (slug: string): Promise<{ data: { available: boolean; slug: string } }> =>
    fetchWithCredentials(`/api/organizations/check-slug/${encodeURIComponent(slug)}`),
};
