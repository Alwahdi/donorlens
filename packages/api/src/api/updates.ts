import { apiClient } from '../client';

export interface AppUpdate {
    id: string;
    version: string;
    title: string;
    content: string;
    type: 'feature' | 'improvement' | 'fix' | 'announcement';
    status: 'draft' | 'published';
    published_at: string | null;
    created_at: string;
    updated_at: string;
    created_by: string | null;
}

export interface CreateAppUpdateInput {
    version: string;
    title: string;
    content: string;
    type: AppUpdate['type'];
    status: AppUpdate['status'];
}

export interface UpdateAppUpdateInput extends Partial<CreateAppUpdateInput> { }

export const updatesApi = {
    // Public
    getLatest: (): Promise<AppUpdate | null> => apiClient.get('/api/updates/latest'),

    list: (params?: { page?: number; limit?: number }): Promise<{ data: AppUpdate[]; meta: any }> => {
        const query = new URLSearchParams();
        if (params?.page) query.append('page', String(params.page));
        if (params?.limit) query.append('limit', String(params.limit));
        const queryString = query.toString();
        const url = queryString ? `/api/updates?${queryString}` : '/api/updates';
        return apiClient.get(url);
    },

    // Admin
    adminList: (params?: { page?: number; limit?: number }): Promise<{ data: AppUpdate[]; meta: any }> => {
        const query = new URLSearchParams();
        if (params?.page) query.append('page', String(params.page));
        if (params?.limit) query.append('limit', String(params.limit));
        const queryString = query.toString();
        const url = queryString ? `/api/admin/updates?${queryString}` : '/api/admin/updates';
        return apiClient.get(url);
    },

    adminGet: (id: string): Promise<AppUpdate> => apiClient.get(`/api/admin/updates/${id}`),

    create: (data: CreateAppUpdateInput): Promise<AppUpdate> =>
        apiClient.post('/api/admin/updates', data),

    update: (id: string, data: UpdateAppUpdateInput): Promise<AppUpdate> =>
        apiClient.put(`/api/admin/updates/${id}`, data),

    delete: (id: string): Promise<void> => apiClient.delete(`/api/admin/updates/${id}`),
};
