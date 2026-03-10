/**
 * Content Assist Stream Handler (Tier 3)
 *
 * Handles full LLM generation with optional tool use.
 * Stateless — does not create conversations.
 */

import type { ContentAssistRequest } from './types.js';
import { getRecipe, validateContext } from './recipe-registry.js';
import {
  scrubContext,
  createStreamRehydrator,
  type PlaceholderMap,
} from '../../../infrastructure/ai/pii-scrubber.js';
import { anthropic, type AITool } from '../../../infrastructure/ai/providers/anthropic.js';
import { executeToolCall, CRM_TOOLS } from '../../../infrastructure/ai/tools/index.js';
import { logger } from '../../../infrastructure/observability/logger.js';

type SendFn = (event: string, data: object) => void;

const TONE_INSTRUCTIONS: Record<string, string> = {
  professional: 'Use a professional, polished tone.',
  warm: 'Use a warm, heartfelt, and personal tone.',
  casual: 'Use a friendly, conversational tone.',
  urgent: 'Use an urgent, time-sensitive tone that motivates immediate action.',
  grateful: 'Use a deeply grateful and appreciative tone.',
};

export async function streamContentAssist(
  request: ContentAssistRequest,
  tenant: { organizationId: string; userId: string },
  send: SendFn
): Promise<void> {
  const recipe = getRecipe(request.recipeId);
  if (!recipe) {
    send('error', { message: `Unknown recipe: ${request.recipeId}` });
    return;
  }

  if (recipe.tier !== 3) {
    send('error', { message: 'Only T3 recipes support streaming' });
    return;
  }

  const missing = validateContext(recipe, request.context);
  if (missing.length > 0) {
    send('error', { message: `Missing required context: ${missing.join(', ')}` });
    return;
  }

  // Scrub PII from context
  const { scrubbed: scrubbedContext, map: piiMap } = scrubContext(
    request.context as Record<string, unknown>
  );

  const rehydrator = createStreamRehydrator(piiMap);

  // Build system prompt
  const tone = request.tone ?? 'professional';
  const toneInstruction = TONE_INSTRUCTIONS[tone] ?? TONE_INSTRUCTIONS.professional;
  const systemPrompt = `${recipe.polishPrompt}\n\n${toneInstruction}\n\nContext: ${JSON.stringify(scrubbedContext)}`;

  // Scope tools to only what the recipe needs
  const scopedTools: AITool[] = recipe.tools?.length
    ? CRM_TOOLS.filter((t) => recipe.tools!.includes(t.name))
    : [];

  send('chat_start', { recipeId: request.recipeId });

  // Agentic loop (max 3 rounds for content assist — lighter than chat's 5)
  let messages: Array<{ role: 'user' | 'assistant'; content: any }> = [
    {
      role: 'user',
      content: `Generate content for: ${request.recipeId}. Context: ${JSON.stringify(scrubbedContext)}`,
    },
  ];

  let fullText = '';

  for (let round = 0; round < 3; round++) {
    const events = anthropic.streamWithTools({
      messages,
      system: systemPrompt,
      tools: scopedTools.length > 0 ? scopedTools : undefined,
      maxTokens: recipe.maxTokens ?? 1000,
      temperature: 0.8,
    });

    const toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];

    for await (const event of events) {
      if (event.type === 'text_delta') {
        const rehydrated = rehydrator.push(event.text);
        if (rehydrated) {
          fullText += rehydrated;
          send('text_delta', { text: rehydrated, fullText });
        }
      } else if (event.type === 'tools_ready') {
        toolCalls.push(...event.calls);
      }
    }

    // Flush remaining rehydrator buffer
    const remaining = rehydrator.flush();
    if (remaining) {
      fullText += remaining;
      send('text_delta', { text: remaining, fullText });
    }

    // No tool calls — done
    if (toolCalls.length === 0) break;

    // Execute tools
    const toolResults: Array<{ id: string; name: string; result: unknown }> = [];
    for (const tc of toolCalls) {
      send('tool_start', { id: tc.id, name: tc.name });
      try {
        const result = await executeToolCall(tc.name, tc.input, {
          organizationId: tenant.organizationId,
          userId: tenant.userId,
        });
        toolResults.push({ id: tc.id, name: tc.name, result });
        send('tool_end', { id: tc.id, name: tc.name, result });
      } catch (err: any) {
        logger.warn({ err, tool: tc.name }, 'Content assist tool call failed');
        toolResults.push({ id: tc.id, name: tc.name, result: { error: err.message } });
        send('tool_end', { id: tc.id, name: tc.name, result: { error: err.message } });
      }
    }

    // Feed tool results back for next round
    messages = [
      ...messages,
      {
        role: 'assistant',
        content: [
          ...(fullText ? [{ type: 'text', text: fullText }] : []),
          ...toolCalls.map((tc) => ({
            type: 'tool_use',
            id: tc.id,
            name: tc.name,
            input: tc.input,
          })),
        ],
      },
      {
        role: 'user',
        content: toolResults.map((tr) => ({
          type: 'tool_result',
          tool_use_id: tr.id,
          content: JSON.stringify(tr.result),
        })),
      },
    ];

    // Reset text for next round (tool results produce new text)
    fullText = '';
  }

  send('chat_done', { text: fullText });
}
