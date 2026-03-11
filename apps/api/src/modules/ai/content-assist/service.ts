/**
 * Content Assist Service
 *
 * Handles T1 (template) and T2 (template + Haiku polish) generation.
 * T3 is handled by the stream handler.
 */

import type { ContentAssistRequest, ContentAssistResponse } from './types.js';
import { getRecipe, validateContext } from './recipe-registry.js';
import { interpolate } from './template-engine.js';
import { scrub, rehydrate } from '../../../infrastructure/ai/pii-scrubber.js';
import { anthropic } from '../../../infrastructure/ai/providers/anthropic.js';
import { logger } from '../../../infrastructure/observability/logger.js';
import { cache } from '../../../infrastructure/cache/index.js';
import { createHash } from 'crypto';
import * as prefRepo from '../../ai-intelligence/repositories/preference.repository.js';

// ── Helpers ──────────────────────────────────────────────────────────────────

const TONE_INSTRUCTIONS: Record<string, string> = {
  professional: 'Use a professional, polished tone.',
  warm: 'Use a warm, heartfelt, and personal tone.',
  casual: 'Use a friendly, conversational tone.',
  urgent: 'Use an urgent, time-sensitive tone that motivates immediate action.',
  grateful: 'Use a deeply grateful and appreciative tone.',
};

function contextHash(recipeId: string, context: Record<string, unknown>): string {
  const data = JSON.stringify({ recipeId, context });
  return createHash('sha256').update(data).digest('hex').slice(0, 16);
}

// ── Service ──────────────────────────────────────────────────────────────────

export async function generateContent(
  request: ContentAssistRequest,
  tenant: { organizationId: string; userId: string }
): Promise<ContentAssistResponse> {
  const recipe = getRecipe(request.recipeId);
  if (!recipe) {
    throw Object.assign(new Error(`Unknown recipe: ${request.recipeId}`), { statusCode: 404 });
  }

  if (recipe.tier === 3) {
    throw Object.assign(new Error('T3 recipes must use the streaming endpoint'), {
      statusCode: 400,
    });
  }

  const missing = validateContext(recipe, request.context);
  if (missing.length > 0) {
    throw Object.assign(new Error(`Missing required context: ${missing.join(', ')}`), {
      statusCode: 422,
      details: { missing },
    });
  }

  // ── Tier 1: Template Only ──────────────────────────────────────────────────

  if (recipe.tier === 1) {
    // Check cache for cacheable recipes
    if (recipe.cacheable) {
      const cacheKey = `content-assist:${contextHash(request.recipeId, request.context)}`;
      const cached = await cache.get<string[]>(cacheKey).catch(() => null);
      if (cached) {
        return { variants: cached, tier: 1, tokensUsed: 0, recipeId: request.recipeId };
      }
    }

    const text = interpolate(recipe.template!, request.context);
    const variants = Array(request.variants ?? 1).fill(text);

    // Cache the result
    if (recipe.cacheable) {
      const cacheKey = `content-assist:${contextHash(request.recipeId, request.context)}`;
      await cache.set(cacheKey, variants, 3600).catch(() => {});
    }

    return { variants, tier: 1, tokensUsed: 0, recipeId: request.recipeId };
  }

  // ── Tier 2: Template + Haiku Polish ────────────────────────────────────────

  const draft = interpolate(recipe.template!, request.context);
  const { scrubbed: scrubbedDraft, map } = scrub(draft);

  const tone = request.tone ?? 'professional';
  const toneInstruction = TONE_INSTRUCTIONS[tone] ?? TONE_INSTRUCTIONS.professional;

  let voiceInstruction = '';
  try {
    const prefs = await prefRepo.getPreferences(tenant.organizationId);
    const voicePref = prefs.find(
      (p: any) => (p.preferenceKey ?? p.preference_key) === 'voice_profile'
    );
    if (voicePref) {
      const vp =
        typeof voicePref.preferenceValue === 'string'
          ? JSON.parse(voicePref.preferenceValue)
          : (voicePref.preferenceValue ?? voicePref.preference_value);
      if (vp) {
        const parts = [
          `\n\n## Organization Voice Profile`,
          `Tone: ${vp.tone}, Formality: ${vp.formality}`,
          `Average sentence length: ${vp.avgSentenceLength} words`,
        ];
        if (vp.brandPhrases?.length > 0) {
          parts.push(`Brand phrases to use: ${vp.brandPhrases.join(', ')}`);
        }
        parts.push('Match this communication style.');
        voiceInstruction = parts.join('\n');
      }
    }
  } catch {
    // Non-fatal
  }

  const numVariants = Math.min(request.variants ?? 1, 3);
  const temperatures = [0.7, 0.8, 0.9];

  const variantPromises = Array.from({ length: numVariants }, (_, i) =>
    polishWithHaiku(scrubbedDraft, recipe.polishPrompt!, toneInstruction + voiceInstruction, {
      temperature: temperatures[i] ?? 0.7,
      maxTokens: recipe.maxTokens ?? 200,
    })
  );

  let totalTokens = 0;

  try {
    const results = await Promise.all(
      variantPromises.map(async (p) => {
        const { text, tokens } = await withTimeout(p, 5000);
        totalTokens += tokens;
        return rehydrate(text, map);
      })
    );

    return {
      variants: results,
      tier: 2,
      tokensUsed: totalTokens,
      recipeId: request.recipeId,
    };
  } catch (err) {
    // Fallback: return the un-polished template draft
    logger.warn(
      { err, recipeId: request.recipeId },
      'T2 Haiku polish failed, falling back to template'
    );
    const fallbackText = interpolate(recipe.template!, request.context);
    return {
      variants: Array(numVariants).fill(fallbackText),
      tier: 2,
      tokensUsed: 0,
      recipeId: request.recipeId,
    };
  }
}

// ── Haiku Caller ─────────────────────────────────────────────────────────────

async function polishWithHaiku(
  draft: string,
  polishPrompt: string,
  toneInstruction: string,
  opts: { temperature: number; maxTokens: number }
): Promise<{ text: string; tokens: number }> {
  const systemPrompt = `${polishPrompt}\n\n${toneInstruction}`;

  const text = await anthropic.complete({
    messages: [{ role: 'user', content: draft }],
    system: systemPrompt,
    maxTokens: opts.maxTokens,
    temperature: opts.temperature,
  });

  const tokens = Math.ceil(text.length / 4) + Math.ceil(draft.length / 4);
  return { text: text.trim(), tokens };
}

// ── Timeout Helper ───────────────────────────────────────────────────────────

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Haiku call timed out after ${ms}ms`)), ms)
    ),
  ]);
}
