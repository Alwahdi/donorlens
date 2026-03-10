import { apiClient } from '../client';
import type {
  ContentAssistRequest,
  ContentAssistResponse,
  ContentAssistRecipe,
} from '../types/content-assist';

const BASE = '/api/ai/content-assist';

export const contentAssistApi = {
  async generate(req: ContentAssistRequest): Promise<ContentAssistResponse> {
    return apiClient.post<ContentAssistResponse>(BASE, req);
  },

  async listRecipes(): Promise<ContentAssistRecipe[]> {
    return apiClient.get<ContentAssistRecipe[]>(`${BASE}/recipes`);
  },
};
