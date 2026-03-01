import { apiClient } from '../client';
import type {
  Task,
  CreateTaskInput,
  UpdateTaskInput,
  TaskListFilters,
} from '../types/tasks';

const BASE = '/api/tasks';

export const taskApi = {
  async list(filters: TaskListFilters = {}): Promise<Task[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.priority) params.set('priority', filters.priority);
    if (filters.assignedTo) params.set('assignedTo', filters.assignedTo);
    if (filters.contactId) params.set('contactId', filters.contactId);
    if (filters.dueBefore) params.set('dueBefore', filters.dueBefore);
    if (filters.dueAfter) params.set('dueAfter', filters.dueAfter);
    const qs = params.toString();
    const records = await apiClient.get<Task[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records : [];
  },

  async getById(id: string): Promise<Task> {
    return apiClient.get<Task>(`${BASE}/${id}`);
  },

  create(data: CreateTaskInput, idempotencyKey?: string): Promise<Task> {
    return apiClient.post<Task>(BASE, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  update(id: string, data: UpdateTaskInput): Promise<Task> {
    return apiClient.put<Task>(`${BASE}/${id}`, data);
  },

  complete(id: string): Promise<Task> {
    return apiClient.patch<Task>(`${BASE}/${id}/complete`, {});
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  async listByContact(contactId: string, filters: TaskListFilters = {}): Promise<Task[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.priority) params.set('priority', filters.priority);
    const qs = params.toString();
    const records = await apiClient.get<Task[]>(
      `/api/contacts/${contactId}/tasks${qs ? `?${qs}` : ''}`
    );
    return Array.isArray(records) ? records : [];
  },
};
