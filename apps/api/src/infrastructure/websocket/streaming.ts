/**
 * WebSocket Streaming for AI Responses
 *
 * Real-time streaming of AI completions to clients
 */

import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { logger } from '../observability/logger.js';
import { anthropic } from '../ai/providers/anthropic.js';
import type { AIMessage } from '../ai/providers/anthropic.js';

// =============================================================================
// Types
// =============================================================================

export interface StreamMessage {
  type: 'start' | 'chunk' | 'end' | 'error' | 'tool_call';
  data?: string | Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

// =============================================================================
// WebSocket Setup
// =============================================================================

export async function registerWebSocketRoutes(app: FastifyInstance) {
  await app.register(import('@fastify/websocket'));

  // WebSocket route for AI streaming
  app.get('/ws/ai/stream', { websocket: true }, async (socket, request) => {
    logger.info('WebSocket connection established');

    socket.on('message', async (messageBuffer) => {
      try {
        const message = JSON.parse(messageBuffer.toString());

        if (message.type === 'chat') {
          await handleChatStream(socket, message);
        }
      } catch (error) {
        logger.error({ err: error }, 'WebSocket message error');
        sendMessage(socket, {
          type: 'error',
          data: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    socket.on('close', () => {
      logger.info('WebSocket connection closed');
    });

    socket.on('error', (error) => {
      logger.error({ err: error }, 'WebSocket error');
    });
  });
}

// =============================================================================
// Stream Handlers
// =============================================================================

async function handleChatStream(
  socket: WebSocket,
  message: {
    conversationId?: string;
    messages: AIMessage[];
    system?: string;
    tools?: any[];
  }
) {
  sendMessage(socket, { type: 'start' });

  try {
    let fullResponse = '';

    // Stream AI response
    for await (const chunk of anthropic.stream({
      messages: message.messages,
      system: message.system,
      tools: message.tools,
    })) {
      fullResponse += chunk;

      sendMessage(socket, {
        type: 'chunk',
        data: chunk,
      });
    }

    sendMessage(socket, {
      type: 'end',
      metadata: {
        fullResponse,
        tokensUsed: estimateTokens(fullResponse),
      },
    });
  } catch (error) {
    logger.error({ err: error }, 'AI streaming error');
    sendMessage(socket, {
      type: 'error',
      data: error instanceof Error ? error.message : 'AI streaming failed',
    });
  }
}

// =============================================================================
// Utilities
// =============================================================================

function sendMessage(socket: WebSocket, message: StreamMessage): void {
  if (socket.readyState === 1) {
    // OPEN
    socket.send(JSON.stringify(message));
  }
}

function estimateTokens(text: string): number {
  // Rough estimation: ~4 chars per token
  return Math.ceil(text.length / 4);
}
