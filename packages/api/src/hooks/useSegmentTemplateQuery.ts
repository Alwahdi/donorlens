import { useQuery } from '@tanstack/react-query';
import { segmentTemplateApi } from '../api/segment-templates';
import type { SegmentTemplate, SegmentTemplateFilters } from '../types/segment-templates';

export const segmentTemplateKeys = {
  all: ['segment-templates'] as const,
  lists: () => [...segmentTemplateKeys.all, 'list'] as const,
  list: (filters: SegmentTemplateFilters) => [...segmentTemplateKeys.lists(), filters] as const,
  details: () => [...segmentTemplateKeys.all, 'detail'] as const,
  detail: (id: string) => [...segmentTemplateKeys.details(), id] as const,
};

export function useSegmentTemplateListQuery(filters: SegmentTemplateFilters = {}) {
  return useQuery<SegmentTemplate[]>({
    queryKey: segmentTemplateKeys.list(filters),
    queryFn: () => segmentTemplateApi.list(filters),
    staleTime: 300_000,
  });
}

export function useSegmentTemplateQuery(id: string | undefined) {
  return useQuery<SegmentTemplate>({
    queryKey: segmentTemplateKeys.detail(id!),
    queryFn: () => segmentTemplateApi.getById(id!),
    staleTime: 300_000,
    enabled: !!id,
  });
}
