/**
 * Groq Provider (OpenAI-compatible)
 *
 * Uses the openai SDK pointed at Groq's API base URL.
 * Implements the same StreamEvent interface as the Anthropic provider
 * so stream-handler.ts can swap between them with zero changes.
 */

import OpenAI from 'openai';
import { env } from '../../env.js';
import { logger } from '../../observability/logger.js';
import type { AICompletionOptions, AIMessage, StreamEvent } from './anthropic.js';
import type { AITool } from './anthropic.js';

// Groq model to use — supports tool calling + fast streaming
const GROQ_MODEL = 'llama-3.3-70b-versatile';

// Convert Anthropic-format tools → OpenAI-format tools
function toOpenAITools(tools: AITool[]): OpenAI.Chat.ChatCompletionTool[] {
  return tools.map((t) => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema as Record<string, unknown>,
    },
  }));
}

// Map AIMessage (extended) → OpenAI message param
function toOpenAIMessage(m: AIMessage): OpenAI.Chat.ChatCompletionMessageParam {
  if (m.role === 'tool') {
    return {
      role: 'tool' as const,
      tool_call_id: m.tool_call_id!,
      content: m.content,
    };
  }
  if (m.role === 'assistant' && m.tool_calls && m.tool_calls.length > 0) {
    return {
      role: 'assistant' as const,
      content: m.content || null,
      tool_calls: m.tool_calls,
    };
  }
  return {
    role: m.role as 'user' | 'assistant',
    content: m.content,
  };
}

class GroqProvider {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: env.GROQ_API_KEY ?? '',
      baseURL: 'https://api.groq.com/openai/v1',
      timeout: 30000,
    });
  }

  get isAvailable(): boolean {
    return !!env.GROQ_API_KEY && !env.GROQ_API_KEY.includes('your-');
  }

  async complete(options: AICompletionOptions): Promise<string> {
    const { messages, system, maxTokens = 4096, temperature = 0 } = options;

    const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      ...(system ? [{ role: 'system' as const, content: system }] : []),
      ...messages.map(toOpenAIMessage),
    ];

    try {
      const response = await this.client.chat.completions.create({
        model: GROQ_MODEL,
        max_tokens: maxTokens,
        temperature,
        messages: openaiMessages,
      });

      return response.choices[0]?.message?.content ?? '';
    } catch (error) {
      logger.error({ err: error }, 'Groq completion failed');
      throw error;
    }
  }

  /**
   * Stream with tool-use support — yields StreamEvents.
   * Mirrors the Anthropic provider interface exactly.
   */
  async *streamWithTools(options: AICompletionOptions): AsyncGenerator<StreamEvent> {
    const { messages, system, maxTokens = 4096, tools } = options;

    const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      ...(system ? [{ role: 'system' as const, content: system }] : []),
      ...messages.map(toOpenAIMessage),
    ];

    try {
      const stream = await this.client.chat.completions.create({
        model: GROQ_MODEL,
        max_tokens: maxTokens,
        messages: openaiMessages,
        ...(tools && tools.length > 0
          ? { tools: toOpenAITools(tools), tool_choice: 'auto' as const }
          : {}),
        stream: true,
        stream_options: { include_usage: true },
      });

      // Map of tool_call index → accumulated call data
      const toolCallMap: Record<number, { id: string; name: string; argsJson: string }> = {};

      let inputTokens = 0;
      let outputTokens = 0;

      for await (const chunk of stream) {
        // Usage arrives on the final chunk when stream_options.include_usage = true
        if (chunk.usage) {
          inputTokens = chunk.usage.prompt_tokens ?? 0;
          outputTokens = chunk.usage.completion_tokens ?? 0;
        }

        const choice = chunk.choices[0];
        if (!choice) continue;

        const delta = choice.delta;

        // Text token
        if (delta.content) {
          yield { type: 'text_delta', text: delta.content };
        }

        // Tool call deltas — accumulate by index
        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index;
            if (!toolCallMap[idx]) {
              toolCallMap[idx] = {
                id: tc.id ?? `call_${idx}`,
                name: tc.function?.name ?? '',
                argsJson: '',
              };
            }
            if (tc.function?.name) {
              toolCallMap[idx].name = tc.function.name;
            }
            if (tc.id) {
              toolCallMap[idx].id = tc.id;
            }
            if (tc.function?.arguments) {
              toolCallMap[idx].argsJson += tc.function.arguments;
            }
          }
        }

        // When finish_reason signals tool_calls, emit tools_ready
        if (choice.finish_reason === 'tool_calls') {
          const calls = Object.values(toolCallMap).map((tc) => {
            let input: Record<string, unknown>;
            try {
              input = tc.argsJson ? JSON.parse(tc.argsJson) : {};
            } catch {
              logger.warn({ toolJson: tc.argsJson }, 'Failed to parse tool input JSON');
              input = {};
            }
            return { id: tc.id, name: tc.name, input };
          });

          if (calls.length > 0) {
            yield { type: 'tools_ready', calls };
          }
        }
      }

      yield {
        type: 'done',
        ...(inputTokens || outputTokens ? { usage: { inputTokens, outputTokens } } : {}),
      };
    } catch (error: any) {
      // Groq returns 400 tool_use_failed when Llama generates XML-style tool calls
      // instead of proper OpenAI tool call format. Parse failed_generation to recover.
      const failedGen = error?.error?.failed_generation as string | undefined;
      if (error?.error?.code === 'tool_use_failed' && failedGen) {
        logger.warn({ failedGen }, 'Groq tool_use_failed — attempting to parse failed_generation');
        const parsed = this.parseFailedGeneration(failedGen);
        if (parsed) {
          yield { type: 'tools_ready', calls: [parsed] };
          yield { type: 'done' };
          return;
        }
      }

      logger.error({ err: error }, 'Groq streamWithTools failed');
      throw error;
    }
  }

  /**
   * Parse Groq's failed_generation XML-style tool call format:
   * <function=tool_name{"key": "value"}</function>
   * or <function=tool_name {"key": "value"}</function>
   */
  private parseFailedGeneration(
    gen: string
  ): { id: string; name: string; input: Record<string, unknown> } | null {
    try {
      const match = gen.match(/<function=(\w+)\s*(\{[\s\S]*\})\s*>?\s*<\/function>/);
      if (!match) return null;
      const name = match[1];
      const input = JSON.parse(match[2]);
      return { id: `call_recovered_${Date.now()}`, name, input };
    } catch {
      return null;
    }
  }
}

export const groq = new GroqProvider();
