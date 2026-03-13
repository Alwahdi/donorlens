import { apiClient, API_BASE_URL } from '../client';
import type {
  SupportTicket,
  SupportTicketRecord,
  SupportTicketMessage,
  SupportTicketMessageRecord,
  SupportChatSession,
  SupportChatSessionRecord,
  SupportChatMessage,
  SupportChatMessageRecord,
  SupportAttachment,
  SupportAttachmentRecord,
  CSATSurvey,
  CSATSurveyRecord,
  CreateSupportTicketInput,
  UpdateSupportTicketInput,
  SubmitCSATInput,
  TicketListFilters,
  AdminSupportStats,
  PaginationMeta,
  SuggestedArticle,
  TicketClassification,
} from '../types/support';
import {
  mapSupportTicket,
  mapSupportTicketMessage,
  mapSupportChatSession,
  mapSupportChatMessage,
  mapSupportAttachment,
  mapCSATSurvey,
} from '../types/support';

const BASE = '/api/support';
const ADMIN_BASE = '/api/admin/support';

function buildQueryString(params?: Record<string, unknown>): string {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null);
  if (entries.length === 0) return '';
  return '?' + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
}

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

export const supportApi = {
  // ── Tickets ──────────────────────────────────────────────────────────────────

  async listTickets(): Promise<SupportTicket[]> {
    const records = await apiClient.get<SupportTicketRecord[]>(`${BASE}/tickets`);
    return Array.isArray(records) ? records.map(mapSupportTicket) : [];
  },

  async getTicket(
    id: string
  ): Promise<{ ticket: SupportTicket; messages: SupportTicketMessage[] }> {
    const result = await apiClient.get<{
      ticket: SupportTicketRecord;
      messages: SupportTicketMessageRecord[];
    }>(`${BASE}/tickets/${id}`);
    return {
      ticket: mapSupportTicket(result.ticket),
      messages: Array.isArray(result.messages) ? result.messages.map(mapSupportTicketMessage) : [],
    };
  },

  async createTicket(data: CreateSupportTicketInput): Promise<SupportTicket> {
    const record = await apiClient.post<SupportTicketRecord>(`${BASE}/tickets`, data);
    return mapSupportTicket(record);
  },

  async updateTicket(id: string, data: UpdateSupportTicketInput): Promise<SupportTicket> {
    const record = await apiClient.patch<SupportTicketRecord>(`${BASE}/tickets/${id}`, data);
    return mapSupportTicket(record);
  },

  async addTicketMessage(ticketId: string, message: string): Promise<SupportTicketMessage> {
    const record = await apiClient.post<SupportTicketMessageRecord>(
      `${BASE}/tickets/${ticketId}/messages`,
      { message }
    );
    return mapSupportTicketMessage(record);
  },

  async uploadAttachments(ticketId: string, files: File[]): Promise<SupportAttachment[]> {
    const formData = new FormData();
    files.forEach((file) => formData.append('file', file));

    const csrf = getCsrfToken();
    const headers: Record<string, string> = {};
    if (csrf) headers['x-csrf-token'] = csrf;

    const response = await fetch(`${API_BASE_URL}${BASE}/tickets/${ticketId}/attachments`, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Upload failed' }));
      throw new Error(error.message || error.error || 'Upload failed');
    }

    const json = await response.json();
    const records: SupportAttachmentRecord[] = json.data ?? json;
    return Array.isArray(records) ? records.map(mapSupportAttachment) : [];
  },

  async getAttachments(ticketId: string): Promise<SupportAttachment[]> {
    const records = await apiClient.get<SupportAttachmentRecord[]>(
      `${BASE}/tickets/${ticketId}/attachments`
    );
    return Array.isArray(records) ? records.map(mapSupportAttachment) : [];
  },

  // ── Chat ─────────────────────────────────────────────────────────────────────

  async listChatSessions(): Promise<SupportChatSession[]> {
    const records = await apiClient.get<SupportChatSessionRecord[]>(`${BASE}/chat/sessions`);
    return Array.isArray(records) ? records.map(mapSupportChatSession) : [];
  },

  async getChatSession(
    id: string
  ): Promise<{ session: SupportChatSession; messages: SupportChatMessage[] }> {
    const result = await apiClient.get<{
      session: SupportChatSessionRecord;
      messages: SupportChatMessageRecord[];
    }>(`${BASE}/chat/sessions/${id}`);
    return {
      session: mapSupportChatSession(result.session),
      messages: Array.isArray(result.messages) ? result.messages.map(mapSupportChatMessage) : [],
    };
  },

  async createChatSession(message?: string): Promise<SupportChatSession> {
    const record = await apiClient.post<SupportChatSessionRecord>(`${BASE}/chat/sessions`, {
      message,
    });
    return mapSupportChatSession(record);
  },

  async sendChatMessage(sessionId: string, message: string): Promise<SupportChatMessage> {
    const record = await apiClient.post<SupportChatMessageRecord>(
      `${BASE}/chat/sessions/${sessionId}/messages`,
      { message }
    );
    return mapSupportChatMessage(record);
  },

  async endChatSession(sessionId: string): Promise<SupportChatSession> {
    const record = await apiClient.post<SupportChatSessionRecord>(
      `${BASE}/chat/sessions/${sessionId}/end`
    );
    return mapSupportChatSession(record);
  },

  // ── AI ───────────────────────────────────────────────────────────────────────

  async getAIResponse(sessionId: string, message: string): Promise<{ response: string }> {
    return apiClient.post<{ response: string }>(`${BASE}/chat/sessions/${sessionId}/ai-response`, {
      message,
    });
  },

  async suggestArticles(query: string): Promise<SuggestedArticle[]> {
    const records = await apiClient.post<SuggestedArticle[]>(`${BASE}/ai/suggest-articles`, {
      query,
    });
    return Array.isArray(records) ? records : [];
  },

  async classifyTicket(title: string, description: string): Promise<TicketClassification> {
    return apiClient.post<TicketClassification>(`${BASE}/ai/classify-ticket`, {
      title,
      description,
    });
  },

  // ── Transcript ───────────────────────────────────────────────────────────────

  async getTranscript(sessionId: string): Promise<string> {
    const csrf = getCsrfToken();
    const headers: Record<string, string> = {};
    if (csrf) headers['x-csrf-token'] = csrf;

    const response = await fetch(`${API_BASE_URL}${BASE}/chat/sessions/${sessionId}/transcript`, {
      headers,
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to download transcript');
    return response.text();
  },

  // ── CSAT ─────────────────────────────────────────────────────────────────────

  async submitSurvey(data: SubmitCSATInput): Promise<CSATSurvey> {
    const record = await apiClient.post<CSATSurveyRecord>(`${BASE}/csat`, data);
    return mapCSATSurvey(record);
  },
};

// ── Admin Support API ──────────────────────────────────────────────────────────

export const adminSupportApi = {
  async listTickets(
    params?: TicketListFilters
  ): Promise<{ tickets: SupportTicket[]; pagination: PaginationMeta }> {
    const result = await apiClient.get<{
      tickets: SupportTicketRecord[];
      pagination: PaginationMeta;
    }>(`${ADMIN_BASE}/tickets${buildQueryString(params as Record<string, unknown>)}`);
    return {
      tickets: Array.isArray(result.tickets) ? result.tickets.map(mapSupportTicket) : [],
      pagination: result.pagination,
    };
  },

  async getTicket(
    id: string
  ): Promise<{ ticket: SupportTicket; messages: SupportTicketMessage[] }> {
    const result = await apiClient.get<{
      ticket: SupportTicketRecord;
      messages: SupportTicketMessageRecord[];
    }>(`${ADMIN_BASE}/tickets/${id}`);
    return {
      ticket: mapSupportTicket(result.ticket),
      messages: Array.isArray(result.messages) ? result.messages.map(mapSupportTicketMessage) : [],
    };
  },

  async updateTicket(id: string, data: UpdateSupportTicketInput): Promise<SupportTicket> {
    const record = await apiClient.patch<SupportTicketRecord>(`${ADMIN_BASE}/tickets/${id}`, data);
    return mapSupportTicket(record);
  },

  async addTicketMessage(ticketId: string, message: string): Promise<SupportTicketMessage> {
    const record = await apiClient.post<SupportTicketMessageRecord>(
      `${ADMIN_BASE}/tickets/${ticketId}/messages`,
      { message }
    );
    return mapSupportTicketMessage(record);
  },

  async listChatSessions(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ sessions: SupportChatSession[] }> {
    const result = await apiClient.get<{
      sessions: SupportChatSessionRecord[];
    }>(`${ADMIN_BASE}/chat/sessions${buildQueryString(params as Record<string, unknown>)}`);
    return {
      sessions: Array.isArray(result.sessions) ? result.sessions.map(mapSupportChatSession) : [],
    };
  },

  async getChatSession(
    id: string
  ): Promise<{ session: SupportChatSession; messages: SupportChatMessage[] }> {
    const result = await apiClient.get<{
      session: SupportChatSessionRecord;
      messages: SupportChatMessageRecord[];
    }>(`${ADMIN_BASE}/chat/sessions/${id}`);
    return {
      session: mapSupportChatSession(result.session),
      messages: Array.isArray(result.messages) ? result.messages.map(mapSupportChatMessage) : [],
    };
  },

  async sendChatMessage(sessionId: string, message: string): Promise<SupportChatMessage> {
    const record = await apiClient.post<SupportChatMessageRecord>(
      `${ADMIN_BASE}/chat/sessions/${sessionId}/messages`,
      { message }
    );
    return mapSupportChatMessage(record);
  },

  async endChatSession(sessionId: string): Promise<SupportChatSession> {
    const record = await apiClient.post<SupportChatSessionRecord>(
      `${ADMIN_BASE}/chat/sessions/${sessionId}/end`
    );
    return mapSupportChatSession(record);
  },

  async getStats(): Promise<AdminSupportStats> {
    return apiClient.get<AdminSupportStats>(`${ADMIN_BASE}/stats`);
  },
};
