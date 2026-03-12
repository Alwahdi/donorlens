import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dataExplorerApi } from '../api/data-explorer';
import { dataExplorerKeys } from './useDataExplorerQuery';
import type { SaveQueryInput, ExecuteSqlInput } from '../types/data-explorer';

export function useDataExplorerMutations() {
  const qc = useQueryClient();

  const query = useMutation({
    mutationFn: (question: string) => dataExplorerApi.query(question),
  });

  const executeSql = useMutation({
    mutationFn: (input: ExecuteSqlInput) => dataExplorerApi.executeSql(input),
  });

  const save = useMutation({
    mutationFn: (input: SaveQueryInput) => dataExplorerApi.save(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dataExplorerKeys.saved() });
    },
  });

  const deleteSaved = useMutation({
    mutationFn: (id: string) => dataExplorerApi.deleteSaved(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dataExplorerKeys.saved() });
    },
  });

  return { query, executeSql, save, deleteSaved };
}
