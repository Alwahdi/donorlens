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
  /\b(strategy|recommend|advise|suggest)\b.*\b(campaign|fundrais|engag|retent)\b/i,
  /\b(predict|forecast|project)\b/i,
  /\b(compare|benchmark|correlat)\b.*\b(campaign|donor|event)\b/i,
];

const HAIKU_PATTERNS = [
  /\b(explain|summarize|describe)\b.*\b(trend|pattern|insight|data)\b/i,
  /\b(draft|write|compose)\s+(a\s+)?(thank|email|letter|message|appeal)\b/i,
  /\b(help\s+me|can\s+you)\b.*\b(understand|figure\s+out)\b/i,
];

const GROQ_PATTERNS = [
  /^(hi|hello|hey|howdy|sup|yo)[\s!.,?]*$/i,
  /^(thanks|thank you|thx|ty)[\s!.,?]*$/i,
  /^(ok|okay|got it|sure|alright|sounds good|great|cool|nice)[\s!.,?]*$/i,
  /^(good\s+(morning|afternoon|evening))[\s!.,?]*$/i,
  /^(yes|no|yep|nope|sure|nah)[\s!.,?]*$/i,
  /\b(show|list|view|get|find|search|look\s*up)\b/i,
  /\b(how\s+many|how\s+much|total|count)\b/i,
  /\b(donation|donor|campaign|event)\s+(trend|stat|overview|summary|report|number)\b/i,
  /\b(trend|stat|overview|summary|report|number)\w*\s+(for|of|this|last|quarter|month|year)\b/i,
  /\b(this\s+quarter|last\s+month|this\s+year|recent|latest)\b/i,
  /\b(what|who|when|where|which)\b.*\b(donor|donation|campaign|event)\b/i,
];

function groqAvailable(): boolean {
  const key = process.env.GROQ_API_KEY;
  return !!key && !key.includes('your-');
}

export function selectModel(message: string, hasToolResults = false): ModelTier {
  const hasAnthropic = anthropicAvailable();
  const hasGroq = groqAvailable();

  // Tool result synthesis: Groq for simple data summaries, Haiku for complex
  if (hasToolResults) {
    if (hasGroq && !COMPLEX_PATTERNS.some((p) => p.test(message))) {
      return 'groq';
    }
    return hasAnthropic ? 'haiku' : 'groq';
  }

  // Complex: needs Sonnet for deep reasoning
  if (hasAnthropic && COMPLEX_PATTERNS.some((p) => p.test(message))) {
    return 'sonnet';
  }

  // Mid-tier: drafting, explaining — use Haiku
  if (hasAnthropic && HAIKU_PATTERNS.some((p) => p.test(message))) {
    return 'haiku';
  }

  // Everything else: Groq first (cheapest), fallback to Haiku
  if (hasGroq && GROQ_PATTERNS.some((p) => p.test(message))) {
    return 'groq';
  }

  // Default: Groq if available (cost-efficient), else Haiku
  return hasGroq ? 'groq' : hasAnthropic ? 'haiku' : 'groq';
}
