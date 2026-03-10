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

export interface AIToolTelemetry {
  id: string;
  organizationId: string;
  conversationId?: string;
  messageId?: string;
  userId?: string;
  toolName: string;
  toolInput: Record<string, unknown>;
  toolResultSummary?: string;
  success: boolean;
  errorMessage?: string;
  durationMs: number;
  modelTier?: string;
  round?: number;
  experimentId?: string;
  variant?: string;
  createdAt: string;
}

export interface AIOutcomeAttribution {
  id: string;
  organizationId: string;
  conversationId?: string;
  messageId?: string;
  toolTelemetryId?: string;
  userId?: string;
  aiAction: string;
  aiActionInput: Record<string, unknown>;
  outcomeEvent: string;
  outcomeEntityType: string;
  outcomeEntityId: string;
  outcomeValue?: number;
  outcomeMetadata: Record<string, unknown>;
  attributionType: 'direct' | 'assisted' | 'influenced';
  attributionWindowHours: number;
  attributedAt: string;
  createdAt: string;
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
  results: Record<string, unknown>;
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIExperimentAssignment {
  id: string;
  experimentId: string;
  organizationId: string;
  userId: string;
  variantId: string;
  createdAt: string;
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
