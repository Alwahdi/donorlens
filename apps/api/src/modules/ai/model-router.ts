/**
 * Model Router
 *
 * Selects the appropriate model tier based on message complexity
 * and provider availability.
 */

export type ModelTier = 'groq' | 'haiku' | 'sonnet';

export interface ModelConfig {
  model: string;
  maxTokens: number;
  temperature: number;
}

export const MODEL_CONFIG: Record<ModelTier, ModelConfig> = {
  groq: {
    model: 'llama-3.3-70b-versatile',
    maxTokens: 4096,
    temperature: 0.7,
  },
  haiku: {
    model: 'claude-3-5-haiku-20241022',
    maxTokens: 4096,
    temperature: 0.7,
  },
  sonnet: {
    model: 'claude-sonnet-4-20250514',
    maxTokens: 4096,
    temperature: 0.7,
  },
};

function anthropicAvailable(): boolean {
  const key = process.env.ANTHROPIC_API_KEY;
  return !!key && !key.includes('your-');
}

const COMPLEX_PATTERNS = [
  /\b(draft|write|compose)\s+(a\s+)?(personalized|custom)\b/i,
  /\bwhy\b.*\b(donor|giving|lapsed|churn)\b/i,
  /\b(segment|cohort)\b.*\b(analys|break\s*down|compar)\b/i,
];

const GREETING_PATTERNS = [
  /^(hi|hello|hey|howdy|sup|yo)[\s!.,?]*$/i,
  /^(thanks|thank you|thx|ty)[\s!.,?]*$/i,
  /^(ok|okay|got it|sure|alright|sounds good|great|cool|nice)[\s!.,?]*$/i,
  /^(good\s+(morning|afternoon|evening))[\s!.,?]*$/i,
];

export function selectModel(message: string, hasToolResults = false): ModelTier {
  const hasAnthropic = anthropicAvailable();

  if (hasToolResults) {
    return hasAnthropic ? 'haiku' : 'groq';
  }

  if (hasAnthropic && COMPLEX_PATTERNS.some((p) => p.test(message))) {
    return 'sonnet';
  }

  if (GREETING_PATTERNS.some((p) => p.test(message.trim()))) {
    return 'groq';
  }

  return hasAnthropic ? 'haiku' : 'groq';
}
