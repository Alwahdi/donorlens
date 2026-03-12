import { apiClient } from '../client';
import type { UsageOverview, DailyUsage } from '../types/ai-usage';

function qs(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][];
  return entries.length > 0 ? '?' + new URLSearchParams(entries).toString() : '';
}

export const aiUsageApi = {
  getUsageOverview: (): Promise<UsageOverview> => apiClient.get('/api/ai/analytics/usage'),

  getUsageDaily: async (days?: number): Promise<DailyUsage[]> => {
    const res = await apiClient.get<{ days: number; since: string; daily: DailyUsage[] }>(
      '/api/ai/analytics/usage/daily' + qs({ days: days?.toString() })
    );
    return (res as any).daily ?? res;
  },
};
