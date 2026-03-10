import { useQuery } from '@tanstack/react-query';
import { contentAssistApi } from '../api/content-assist';

export function useRecipeListQuery() {
  return useQuery({
    queryKey: ['content-assist', 'recipes'],
    queryFn: () => contentAssistApi.listRecipes(),
    staleTime: Infinity,
  });
}
