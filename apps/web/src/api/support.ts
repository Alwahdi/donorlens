/**
 * Support API Client
 *
 * Type-safe HTTP client for support tickets and chat endpoints.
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
    'Content-Type': 'application/json',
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

export interface SupportTicket {
  id: string;
  organizationId: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface SupportTicketMessage {
  id: string;
  ticketId: string;
  userId: string;
  isAdminReply: boolean;
  message: string;
  createdAt: string;
}

export interface SupportChatSession {
  id: string;
  organizationId: string;
  userId: string;
  status: string;
  startedAt: string;
  endedAt: string | null;
}

export interface SupportChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  isAdminMessage: boolean;
  message: string;
  createdAt: string;
}

export interface SupportAttachment {
  id: string;
  entityType: string;
  entityId: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  createdAt: string;
}

export interface CreateTicketInput {
  title: string;
  description: string;
  category: string;
  priority?: string;
}

export interface UpdateTicketInput {
  status?: string;
  priority?: string;
  assigned_to?: string | null;
}

// ---------------------------------------------------------------------------
// User Support API
// ---------------------------------------------------------------------------

export const supportApi = {
  // Tickets
  getTickets: (): Promise<{ data: SupportTicket[] }> =>
    fetchWithCredentials('/api/support/tickets'),

  getTicket: (
    id: string
  ): Promise<{ data: { ticket: SupportTicket; messages: SupportTicketMessage[] } }> =>
    fetchWithCredentials(`/api/support/tickets/${id}`),

  createTicket: (data: CreateTicketInput): Promise<{ data: SupportTicket }> =>
    fetchWithCredentials('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTicket: (id: string, data: UpdateTicketInput): Promise<{ data: SupportTicket }> =>
    fetchWithCredentials(`/api/support/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  addTicketMessage: (ticketId: string, message: string): Promise<{ data: SupportTicketMessage }> =>
    fetchWithCredentials(`/api/support/tickets/${ticketId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  uploadAttachments: async (
    ticketId: string,
    files: File[]
  ): Promise<{ data: SupportAttachment[] }> => {
    const ALLOWED_TYPES = new Set([
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
      'application/pdf',
      'text/csv',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]);
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

    for (const file of files) {
      if (!ALLOWED_TYPES.has(file.type)) {
        throw new Error(`File type "${file.type || 'unknown'}" is not allowed`);
      }
      if (file.size > MAX_FILE_SIZE) {
        throw new Error(`File "${file.name}" exceeds the 5MB size limit`);
      }
    }

    const formData = new FormData();
    files.forEach((file) => formData.append('file', file));

    const csrf = getCsrfToken();
    const headers: Record<string, string> = {};
    if (csrf) headers['x-csrf-token'] = csrf;

    const url = new URL(`${API_BASE_URL}/api/support/tickets/${ticketId}/attachments`);
    const response = await fetch(url.toString(), {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Upload failed' }));
      throw new Error(error.message || error.error || 'Upload failed');
    }

    return response.json();
  },

  getAttachments: (ticketId: string): Promise<{ data: SupportAttachment[] }> =>
    fetchWithCredentials(`/api/support/tickets/${ticketId}/attachments`),

  // Chat
  getChatSessions: (): Promise<{ data: SupportChatSession[] }> =>
    fetchWithCredentials('/api/support/chat/sessions'),

  getChatSession: (
    id: string
  ): Promise<{ data: { session: SupportChatSession; messages: SupportChatMessage[] } }> =>
    fetchWithCredentials(`/api/support/chat/sessions/${id}`),

  createChatSession: (message?: string): Promise<{ data: SupportChatSession }> =>
    fetchWithCredentials('/api/support/chat/sessions', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  sendChatMessage: (sessionId: string, message: string): Promise<{ data: SupportChatMessage }> =>
    fetchWithCredentials(`/api/support/chat/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  endChatSession: (sessionId: string): Promise<{ data: SupportChatSession }> =>
    fetchWithCredentials(`/api/support/chat/sessions/${sessionId}/end`, {
      method: 'POST',
    }),

  getAIResponse: (sessionId: string, message: string): Promise<{ data: { response: string } }> =>
    fetchWithCredentials(`/api/support/chat/sessions/${sessionId}/ai-response`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  getTranscript: async (sessionId: string): Promise<string> => {
    const csrf = getCsrfToken();
    const headers: Record<string, string> = {};
    if (csrf) headers['x-csrf-token'] = csrf;
    const url = new URL(`${API_BASE_URL}/api/support/chat/sessions/${sessionId}/transcript`);
    const response = await fetch(url.toString(), { headers, credentials: 'include' });
    if (!response.ok) throw new Error('Failed to download transcript');
    return response.text();
  },

  suggestArticles: (
    query: string
  ): Promise<{
    data: Array<{ id: string; title: string; slug: string; excerpt: string | null }>;
  }> =>
    fetchWithCredentials('/api/support/ai/suggest-articles', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  classifyTicket: (
    title: string,
    description: string
  ): Promise<{ data: { category: string; priority: string } }> =>
    fetchWithCredentials('/api/support/ai/classify-ticket', {
      method: 'POST',
      body: JSON.stringify({ title, description }),
    }),
};

// ---------------------------------------------------------------------------
// Admin Support API
// ---------------------------------------------------------------------------

export interface AdminSupportStats {
  openTickets: number;
  inProgressTickets: number;
  resolvedToday: number;
  activeChats: number;
}

export interface AdminSupportTicket extends SupportTicket {
  userId: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export const adminSupportApi = {
  // Tickets
  getTickets: (params?: {
    status?: string;
    priority?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: { tickets: AdminSupportTicket[]; pagination: PaginationMeta } }> =>
    fetchWithCredentials(`/api/admin/support/tickets${buildQueryString(params)}`),

  getTicket: (
    id: string
  ): Promise<{ data: { ticket: AdminSupportTicket; messages: SupportTicketMessage[] } }> =>
    fetchWithCredentials(`/api/admin/support/tickets/${id}`),

  updateTicket: (id: string, data: UpdateTicketInput): Promise<{ data: SupportTicket }> =>
    fetchWithCredentials(`/api/admin/support/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  addTicketMessage: (ticketId: string, message: string): Promise<{ data: SupportTicketMessage }> =>
    fetchWithCredentials(`/api/admin/support/tickets/${ticketId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Chat
  getChatSessions: (params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: { sessions: SupportChatSession[] } }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions${buildQueryString(params)}`),

  getChatSession: (
    id: string
  ): Promise<{ data: { session: SupportChatSession; messages: SupportChatMessage[] } }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions/${id}`),

  sendChatMessage: (sessionId: string, message: string): Promise<{ data: SupportChatMessage }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  endChatSession: (sessionId: string): Promise<{ data: SupportChatSession }> =>
    fetchWithCredentials(`/api/admin/support/chat/sessions/${sessionId}/end`, {
      method: 'POST',
    }),

  // Stats
  getStats: (): Promise<{ data: AdminSupportStats }> =>
    fetchWithCredentials('/api/admin/support/stats'),
};
