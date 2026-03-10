export interface AIFeedback {
  id: string;
  organizationId: string;
  userId: string;
  messageId: string;
  conversationId: string;
  rating: -1 | 1;
  comment?: string;
  tags?: string[];
  createdAt: string;
}

export interface AIToolMetrics {
  toolName: string;
  totalCalls: number;
  successRate: number;
  avgDurationMs: number;
  errorRate: number;
}

export interface AIAttributionMetrics {
  outcomeEvent: string;
  count: number;
  totalValue: number;
  directCount: number;
  assistedCount: number;
  influencedCount: number;
}

export interface AIFeedbackMetrics {
  totalFeedback: number;
  positiveCount: number;
  negativeCount: number;
  avgRating: number;
  trend: { date: string; avgRating: number; count: number }[];
}

export interface AIAnalyticsOverview {
  totalConversations: number;
  totalToolCalls: number;
  avgFeedbackScore: number;
  positiveRate: number;
  attributedRevenue: {
    direct: number;
    assisted: number;
    influenced: number;
    total: number;
  };
  topTools: { toolName: string; count: number; successRate: number }[];
}

export interface AIExperiment {
  id: string;
  organizationId?: string;
  name: string;
  description?: string;
  status: 'draft' | 'running' | 'paused' | 'completed';
  experimentType: string;
  targetFlag?: string;
  variants: ExperimentVariant[];
  minSampleSize: number;
  confidenceLevel: number;
  winnerVariant?: string;
  results?: Record<string, unknown>;
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExperimentVariant {
  id: string;
  name: string;
  weight: number;
  config: ExperimentVariantConfig;
}

export interface ExperimentVariantConfig {
  model?: string;
  temperature?: number;
  systemPromptSuffix?: string;
  toolOrder?: string[];
}

export interface ExperimentResults {
  experimentId: string;
  variants: {
    variantId: string;
    name: string;
    sampleSize: number;
    feedbackScore: number;
    toolSuccessRate: number;
    avgDurationMs: number;
    attributedRevenue: number;
  }[];
  isSignificant: boolean;
  pValue?: number;
}

export interface SubmitFeedbackInput {
  messageId: string;
  conversationId: string;
  rating: -1 | 1;
  comment?: string;
  tags?: string[];
}

export interface CreateExperimentInput {
  name: string;
  description?: string;
  experimentType: string;
  targetFlag?: string;
  variants: ExperimentVariant[];
  minSampleSize?: number;
  confidenceLevel?: number;
}

export interface UpdateExperimentInput {
  status?: string;
  winnerVariant?: string;
  name?: string;
  description?: string;
}
