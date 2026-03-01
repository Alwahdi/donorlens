import { useMutation, useQueryClient } from '@tanstack/react-query';
import { segmentApi } from '../api/segments';
import { segmentKeys } from './useSegmentQuery';
import type {
  CreateSegmentInput,
  UpdateSegmentInput,
  RuleGroup,
  SegmentPreview,
} from '../types/segments';

export function useSegmentMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: segmentKeys.lists() });

  const invalidateSegment = (id: string) =>
    queryClient.invalidateQueries({ queryKey: segmentKeys.detail(id) });

  const create = useMutation({
    mutationFn: (data: CreateSegmentInput) => segmentApi.create(data),
    onSuccess: () => {
      invalidateList();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSegmentInput }) =>
      segmentApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateList();
      invalidateSegment(vars.id);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => segmentApi.delete(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const refresh = useMutation({
    mutationFn: (id: string) => segmentApi.refresh(id),
    onSuccess: (result) => {
      invalidateList();
      invalidateSegment(result.id);
      queryClient.invalidateQueries({ queryKey: [...segmentKeys.all, 'contacts', result.id] });
    },
  });

  const preview = useMutation<SegmentPreview, Error, RuleGroup>({
    mutationFn: (rules: RuleGroup) => segmentApi.preview(rules),
  });

  return { create, update, remove, refresh, preview };
}
