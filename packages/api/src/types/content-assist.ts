// ── Content Assist Types ─────────────────────────────────────────────────────

export type ContentAssistTier = 1 | 2 | 3;

export type ContentAssistTone = 'professional' | 'warm' | 'casual' | 'urgent' | 'grateful';

export interface ContentAssistRequest {
  recipeId: string;
  context: Record<string, unknown>;
  tone?: ContentAssistTone;
  variants?: number;
}

export interface ContentAssistResponse {
  variants: string[];
  tier: ContentAssistTier;
  tokensUsed: number;
  recipeId: string;
}

export interface ContentAssistRecipe {
  id: string;
  tier: ContentAssistTier;
  label: string;
  description: string;
  template?: string;
  polishPrompt?: string;
  requiredContext: string[];
  tools?: string[];
  maxTokens?: number;
  cacheable: boolean;
  tones: ContentAssistTone[];
}
