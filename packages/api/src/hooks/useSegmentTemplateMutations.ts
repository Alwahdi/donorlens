import { useMutation, useQueryClient } from '@tanstack/react-query';
import { segmentTemplateApi } from '../api/segment-templates';
import { segmentTemplateKeys } from './useSegmentTemplateQuery';
import type {
  CreateSegmentTemplateInput,
  UpdateSegmentTemplateInput,
} from '../types/segment-templates';

export function useSegmentTemplateMutations() {
  const qc = useQueryClient();

  const invalidateList = () => qc.invalidateQueries({ queryKey: segmentTemplateKeys.lists() });

  const create = useMutation({
    mutationFn: (data: CreateSegmentTemplateInput) => segmentTemplateApi.create(data),
    onSuccess: invalidateList,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSegmentTemplateInput }) =>
      segmentTemplateApi.update(id, data),
    onSuccess: (_, { id }) => {
      invalidateList();
      qc.invalidateQueries({ queryKey: segmentTemplateKeys.detail(id) });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => segmentTemplateApi.delete(id),
    onSuccess: invalidateList,
  });

  const use = useMutation({
    mutationFn: (id: string) => segmentTemplateApi.use(id),
    onSuccess: invalidateList,
  });

  return { create, update, remove, use };
}
