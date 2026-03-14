import { apiClient } from '../client.js';
import type {
  Form,
  FormSubmission,
  CreateFormInput,
  UpdateFormInput,
  FormFilters,
  FormAnalytics,
  FormEmbedCode,
} from '../types/forms.js';

const BASE = '/api/forms';

export const formApi = {
  async list(filters: FormFilters = {}): Promise<Form[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.search) params.set('search', filters.search);
    if (filters.type) params.set('type', filters.type);
    const qs = params.toString();
    const data = await apiClient.get<Form[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  getById(id: string): Promise<Form> {
    return apiClient.get<Form>(`${BASE}/${id}`);
  },

  create(data: CreateFormInput): Promise<Form> {
    return apiClient.post<Form>(BASE, data);
  },

  update(id: string, data: UpdateFormInput): Promise<Form> {
    return apiClient.put<Form>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  clone(id: string): Promise<Form> {
    return apiClient.post<Form>(`${BASE}/${id}/clone`, {});
  },

  getAnalytics(id: string): Promise<FormAnalytics> {
    return apiClient.get<FormAnalytics>(`${BASE}/${id}/analytics`);
  },

  getSubmissions(id: string, page = 1, limit = 20): Promise<FormSubmission[]> {
    const data = apiClient.get<FormSubmission[]>(
      `${BASE}/${id}/submissions?page=${page}&limit=${limit}`
    );
    return data;
  },

  getEmbedCode(id: string): Promise<FormEmbedCode> {
    return apiClient.get<FormEmbedCode>(`${BASE}/${id}/embed`);
  },
};

// Public form API (no auth)
export const publicFormApi = {
  getBySlug(orgSlug: string, slug: string): Promise<Form> {
    return apiClient.get<Form>(`/public/forms/${orgSlug}/${slug}`);
  },

  trackView(orgSlug: string, slug: string): Promise<void> {
    return apiClient.post<void>(`/public/forms/${orgSlug}/${slug}/view`, {});
  },

  submit(
    orgSlug: string,
    slug: string,
    data: Record<string, any>
  ): Promise<{ submissionId: string }> {
    return apiClient.post<{ submissionId: string }>(
      `/public/forms/${orgSlug}/${slug}/submit`,
      data
    );
  },
};
