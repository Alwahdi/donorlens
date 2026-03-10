/**
 * Anthropic Claude Integration
 *
 * Primary AI provider for agentic workflows
 */

import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../env.js';
import { logger } from '../../observability/logger.js';
import { CircuitBreaker } from '../../resilience/circuit-breaker.js';

// =============================================================================
// Types
// =============================================================================

export interface AIMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

export interface AIStreamChunk {
  type: 'content_block_delta' | 'message_stop';
  delta?: {
    type: 'text_delta';
    text: string;
  };
}

export interface AIToolCall {
  id?: string;
  name: string;
  parameters: Record<string, unknown>;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  system?: string;
  maxTokens?: number;
  temperature?: number;
  tools?: AITool[];
  stream?: boolean;
}

export interface AITool {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export type StreamEvent =
  | { type: 'text_delta'; text: string }
  | {
      type: 'tools_ready';
      calls: Array<{ id: string; name: string; input: Record<string, unknown> }>;
    }
  | { type: 'done'; usage?: { inputTokens: number; outputTokens: number } };

// =============================================================================
// Anthropic Client
// =============================================================================

class AnthropicProvider {
  private client: Anthropic;
  private model: string;
  private breaker: CircuitBreaker;

  constructor() {
    this.client = new Anthropic({
      apiKey: env.ANTHROPIC_API_KEY,
      timeout: 30000,
    });
    this.model = env.AI_MODEL;
    this.breaker = new CircuitBreaker({
      name: 'anthropic',
      failureThreshold: 3,
      resetTimeout: 60_000,
      isTransient: (err) => {
        if (err instanceof Anthropic.APIConnectionError) return true;
        if (err instanceof Anthropic.RateLimitError) return true;
        if (err instanceof Anthropic.InternalServerError) return true;
        return false;
      },
    });
  }

  get circuitState() {
    return this.breaker.stats;
  }

  /**
   * Generate completion
   */
  async complete(options: AICompletionOptions): Promise<string> {
    const { messages, system, maxTokens = 4096, temperature = 1.0, tools } = options;

    return this.breaker.execute(async () => {
      try {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: maxTokens,
          temperature,
          system,
          messages: messages.map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
          ...(tools && { tools }),
        });

        const textContent = response.content.find((c) => c.type === 'text');
        return textContent && 'text' in textContent ? textContent.text : '';
      } catch (error) {
        logger.error({ err: error }, 'AI completion failed');
        throw error;
      }
    });
  }

  /**
   * Stream completion
   */
  async *stream(options: AICompletionOptions): AsyncGenerator<string> {
    const { messages, system, maxTokens = 4096, temperature = 1.0, tools } = options;

    // Circuit breaker check (can't wrap generators, so check before starting)
    if (this.breaker.currentState === 'OPEN') {
      throw new Error('Circuit breaker OPEN for anthropic — service temporarily unavailable');
    }

    try {
      const stream = await this.client.messages.create({
        model: this.model,
        max_tokens: maxTokens,
        temperature,
        system,
        messages: messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
        ...(tools && { tools }),
        stream: true,
      });

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
          yield chunk.delta.text;
        }
      }
    } catch (error) {
      logger.error({ err: error }, 'AI streaming failed');
      throw error;
    }
  }

  /**
   * Stream with tool use support — yields StreamEvents
   */
  async *streamWithTools(options: AICompletionOptions): AsyncGenerator<StreamEvent> {
    const { messages, system, maxTokens = 4096, temperature = 1.0, tools } = options;

    if (this.breaker.currentState === 'OPEN') {
      throw new Error('Circuit breaker OPEN for anthropic — service temporarily unavailable');
    }

    try {
      const stream = await this.client.messages.create({
        model: this.model,
        max_tokens: maxTokens,
        temperature,
        system,
        messages: messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
        ...(tools && { tools }),
        stream: true,
      });

      const toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];
      let currentToolId: string | null = null;
      let currentToolName: string | null = null;
      let currentToolJson = '';

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_start') {
          if (chunk.content_block.type === 'tool_use') {
            currentToolId = chunk.content_block.id;
            currentToolName = chunk.content_block.name;
            currentToolJson = '';
          }
        } else if (chunk.type === 'content_block_delta') {
          if (chunk.delta.type === 'text_delta') {
            yield { type: 'text_delta', text: chunk.delta.text };
          } else if (chunk.delta.type === 'input_json_delta') {
            currentToolJson += chunk.delta.partial_json;
          }
        } else if (chunk.type === 'content_block_stop') {
          if (currentToolId && currentToolName) {
            let input: Record<string, unknown> = {};
            try {
              input = currentToolJson ? JSON.parse(currentToolJson) : {};
            } catch (err) {
              logger.warn({ err, toolJson: currentToolJson }, 'Failed to parse tool input JSON');
              input = {};
            }
            toolCalls.push({ id: currentToolId, name: currentToolName, input });
            currentToolId = null;
            currentToolName = null;
            currentToolJson = '';
          }
        }
      }

      if (toolCalls.length > 0) {
        yield { type: 'tools_ready', calls: toolCalls };
      }

      yield { type: 'done' };
    } catch (error) {
      logger.error({ err: error }, 'AI streamWithTools failed');
      throw error;
    }
  }

  /**
   * Complete with tool use
   */
  async completeWithTools(
    options: AICompletionOptions
  ): Promise<{ text: string; toolCalls: AIToolCall[] }> {
    const { messages, system, maxTokens = 4096, temperature = 1.0, tools } = options;

    if (!tools || tools.length === 0) {
      const text = await this.complete(options);
      return { text, toolCalls: [] };
    }

    return this.breaker.execute(async () => {
      try {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: maxTokens,
          temperature,
          system,
          messages: messages.map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
          tools,
        });

        const textContent = response.content.find((c) => c.type === 'text');
        const text = textContent && 'text' in textContent ? textContent.text : '';

        const toolCalls: AIToolCall[] = [];
        for (const c of response.content) {
          if (c.type === 'tool_use') {
            toolCalls.push({
              id: c.id,
              name: c.name,
              parameters: c.input as Record<string, unknown>,
            });
          }
        }

        return { text, toolCalls };
      } catch (error) {
        logger.error({ err: error }, 'AI tool completion failed');
        throw error;
      }
    });
  }
}

export const anthropic = new AnthropicProvider();
