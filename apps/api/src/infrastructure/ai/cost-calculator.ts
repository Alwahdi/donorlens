const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  'claude-sonnet-4-20250514': { input: 3.0, output: 15.0 },
  'claude-sonnet-4-5-20250929': { input: 3.0, output: 15.0 },
  'claude-3-5-haiku-20241022': { input: 0.8, output: 4.0 },
  'llama-3.3-70b-versatile': { input: 0.59, output: 0.79 },
};

const DEFAULT_PRICING = { input: 3.0, output: 15.0 };

export function calculateCost(
  modelName: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = MODEL_PRICING[modelName] ?? DEFAULT_PRICING;
  return (inputTokens * pricing.input + outputTokens * pricing.output) / 1_000_000;
}

export function getModelPricing(modelName: string) {
  return MODEL_PRICING[modelName] ?? DEFAULT_PRICING;
}
