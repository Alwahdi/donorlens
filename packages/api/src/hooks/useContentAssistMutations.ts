import { useMutation } from '@tanstack/react-query';
import { contentAssistApi } from '../api/content-assist';
import type { ContentAssistRequest } from '../types/content-assist';

export function useContentAssistMutation() {
  return useMutation({
    mutationFn: (req: ContentAssistRequest) => contentAssistApi.generate(req),
  });
}
