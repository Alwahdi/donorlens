import { apiClient } from '../client';
import type {
  Event,
  EventRecord,
  EventTicket,
  EventTicketRecord,
  EventAttendee,
  EventAttendeeRecord,
  EventStats,
  CreateEventInput,
  UpdateEventInput,
  EventListFilters,
  CreateTicketInput,
  UpdateTicketInput,
  CreateAttendeeInput,
  CloneEventInput,
  BulkStatusChangeInput,
  BulkStatusChangeResult,
  SaveAsTemplateInput,
  CreateFromTemplateInput,
  TemplateFilters,
  EventActivityEntry,
} from '../types/events';
import { mapEvent, mapEventTicket, mapEventAttendee } from '../types/events';

const BASE = '/api/events';

export const eventApi = {
  // ── Events ──────────────────────────────────────────────────────────────────

  async list(filters: EventListFilters = {}): Promise<Event[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.search) params.set('search', filters.search);
    if (filters.status) params.set('status', filters.status);
    if (filters.type) params.set('type', filters.type);
    if (filters.campaignId) params.set('campaignId', filters.campaignId);
    const qs = params.toString();
    const records = await apiClient.get<EventRecord[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records.map(mapEvent) : [];
  },

  async getById(id: string): Promise<Event> {
    const record = await apiClient.get<EventRecord>(`${BASE}/${id}`);
    return mapEvent(record);
  },

  create(data: CreateEventInput, idempotencyKey?: string): Promise<Event> {
    return apiClient
      .post<EventRecord>(BASE, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapEvent);
  },

  update(id: string, data: UpdateEventInput): Promise<Event> {
    return apiClient.put<EventRecord>(`${BASE}/${id}`, data).then(mapEvent);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  async getStats(id: string): Promise<EventStats> {
    return apiClient.get<EventStats>(`${BASE}/${id}/stats`);
  },

  // ── Tickets ──────────────────────────────────────────────────────────────────

  async getTickets(eventId: string): Promise<EventTicket[]> {
    const records = await apiClient.get<EventTicketRecord[]>(`${BASE}/${eventId}/tickets`);
    return Array.isArray(records) ? records.map(mapEventTicket) : [];
  },

  createTicket(eventId: string, data: CreateTicketInput): Promise<EventTicket> {
    return apiClient
      .post<EventTicketRecord>(`${BASE}/${eventId}/tickets`, data)
      .then(mapEventTicket);
  },

  updateTicket(eventId: string, ticketId: string, data: UpdateTicketInput): Promise<EventTicket> {
    return apiClient
      .put<EventTicketRecord>(`${BASE}/${eventId}/tickets/${ticketId}`, data)
      .then(mapEventTicket);
  },

  // ── Attendees ────────────────────────────────────────────────────────────────

  async getAttendees(
    eventId: string,
    filters: { page?: number; limit?: number; status?: string } = {}
  ): Promise<EventAttendee[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString();
    const records = await apiClient.get<EventAttendeeRecord[]>(
      `${BASE}/${eventId}/attendees${qs ? `?${qs}` : ''}`
    );
    return Array.isArray(records) ? records.map(mapEventAttendee) : [];
  },

  registerAttendee(eventId: string, data: CreateAttendeeInput, idempotencyKey?: string): Promise<EventAttendee> {
    return apiClient
      .post<EventAttendeeRecord>(`${BASE}/${eventId}/attendees`, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapEventAttendee);
  },

  checkInAttendee(eventId: string, attendeeId: string): Promise<EventAttendee> {
    return apiClient
      .patch<EventAttendeeRecord>(`${BASE}/${eventId}/attendees/${attendeeId}/check-in`, {})
      .then(mapEventAttendee);
  },

  cancelAttendee(eventId: string, attendeeId: string): Promise<EventAttendee> {
    return apiClient
      .patch<EventAttendeeRecord>(`${BASE}/${eventId}/attendees/${attendeeId}/cancel`, {})
      .then(mapEventAttendee);
  },

  // ── Clone & Templates ──────────────────────────────────────────────────────

  clone(id: string, data?: CloneEventInput, idempotencyKey?: string): Promise<Event> {
    return apiClient
      .post<EventRecord>(`${BASE}/${id}/clone`, data ?? {}, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapEvent);
  },

  async listTemplates(filters: TemplateFilters = {}): Promise<Event[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    const records = await apiClient.get<EventRecord[]>(`${BASE}/templates${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records.map(mapEvent) : [];
  },

  saveAsTemplate(id: string, data: SaveAsTemplateInput, idempotencyKey?: string): Promise<Event> {
    return apiClient
      .post<EventRecord>(`${BASE}/${id}/save-as-template`, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapEvent);
  },

  createFromTemplate(templateId: string, data: CreateFromTemplateInput, idempotencyKey?: string): Promise<Event> {
    return apiClient
      .post<EventRecord>(`${BASE}/templates/${templateId}/create`, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapEvent);
  },

  deleteTemplate(templateId: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/templates/${templateId}`);
  },

  // ── Bulk Operations ────────────────────────────────────────────────────────

  bulkStatusChange(data: BulkStatusChangeInput): Promise<BulkStatusChangeResult> {
    return apiClient.post<BulkStatusChangeResult>(`${BASE}/bulk/status`, data);
  },

  // ── Activity ───────────────────────────────────────────────────────────────

  async getActivity(eventId: string, params?: { limit?: number; offset?: number }): Promise<EventActivityEntry[]> {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    const query = qs.toString();
    return apiClient.get<EventActivityEntry[]>(`${BASE}/${eventId}/activity${query ? `?${query}` : ''}`);
  },
};
