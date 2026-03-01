import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { updatesApi, CreateAppUpdateInput, UpdateAppUpdateInput } from '../api/updates';

export const updateKeys = {
    all: ['updates'] as const,
    lists: () => [...updateKeys.all, 'list'] as const,
    list: (filters: string) => [...updateKeys.lists(), { filters }] as const,
    details: () => [...updateKeys.all, 'detail'] as const,
    detail: (id: string) => [...updateKeys.details(), id] as const,
    latest: () => [...updateKeys.all, 'latest'] as const,
    adminLists: () => [...updateKeys.all, 'admin-list'] as const,
};

export function useLatestUpdateQuery() {
    return useQuery({
        queryKey: updateKeys.latest(),
        queryFn: () => updatesApi.getLatest(),
        staleTime: 1000 * 60 * 5, // 5 minutes
    });
}

export function useAdminUpdatesQuery(page = 1, limit = 20) {
    return useQuery({
        queryKey: [...updateKeys.adminLists(), { page, limit }],
        queryFn: () => updatesApi.adminList({ page, limit }),
    });
}

export function useAdminUpdateDetailQuery(id: string) {
    return useQuery({
        queryKey: updateKeys.detail(id),
        queryFn: () => updatesApi.adminGet(id),
        enabled: !!id && id !== 'new',
    });
}

export function useUpdateMutations() {
    const queryClient = useQueryClient();

    const createUpdate = useMutation({
        mutationFn: (data: CreateAppUpdateInput) => updatesApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: updateKeys.all });
        },
    });

    const updateUpdate = useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateAppUpdateInput }) =>
            updatesApi.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: updateKeys.all });
        },
    });

    const deleteUpdate = useMutation({
        mutationFn: (id: string) => updatesApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: updateKeys.all });
        },
    });

    return { createUpdate, updateUpdate, deleteUpdate };
}
