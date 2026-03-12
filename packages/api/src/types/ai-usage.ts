export interface UsageOverview {
  tokensUsed: number;
  tokenLimit: number;
  percentUsed: number;
  costUsd: number;
  requestCount: number;
  modelBreakdown: ModelBreakdown[];
  topUsers: TopUser[];
}

export interface ModelBreakdown {
  modelName: string;
  modelTier: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  requestCount: number;
}

export interface TopUser {
  userId: string;
  tokensUsed: number;
  requestCount: number;
}

export interface DailyUsage {
  date: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  requestCount: number;
  uniqueUsers: number;
}
