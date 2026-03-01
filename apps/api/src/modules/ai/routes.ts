import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requireFeatureFlag } from '../../infrastructure/feature-flags/index.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { anthropic } from '../../infrastructure/ai/providers/anthropic.js';
import { conversationService } from '../../infrastructure/ai/conversations.js';
import { executeToolCall, CRM_TOOLS } from '../../infrastructure/ai/agent-tools.js';
import { streamHandler } from './stream-handler.js';
import { aiRateLimit } from '../../infrastructure/http/rate-limit-enhanced.js';
import { z } from 'zod';

const chatSchema = z.object({
  message: z.string().min(1),
  conversationId: z.string().uuid().nullish(),
  system: z.string().optional(),
});

const streamChatSchema = z.object({
  message: z.string().min(1),
  conversationId: z.string().uuid().nullish(),
});

export async function aiRoutes(app: FastifyInstance) {
  // Chat endpoint (non-streaming)
  app.post(
    '/api/ai/chat',
    {
      preHandler: [requireAuth, requireTenantContext(), requireFeatureFlag('ai-assistant')],
      config: { rateLimit: aiRateLimit },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const body = chatSchema.parse(request.body);

      let conversation: Awaited<ReturnType<typeof conversationService.createConversation>> | null =
        null;
      if (body.conversationId) {
        conversation = await conversationService.getConversation(body.conversationId);
      } else {
        conversation = await conversationService.createConversation({
          organizationId,
          userId,
          title: body.message.substring(0, 100),
          context: {},
        });
      }
      if (!conversation) {
        return reply.status(404).send({ error: { message: 'Conversation not found' } });
      }

      await conversationService.addMessage({
        conversationId: conversation.id,
        role: 'user',
        content: body.message,
        tokensUsed: Math.ceil(body.message.length / 4),
      });

      const messages = await conversationService.getMessages(conversation.id, 20);
      const formattedMessages = messages.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content as any,
      }));

      // Multi-round agentic loop (max 5 rounds)
      let currentMessages: any[] = formattedMessages;
      let finalText = '';
      const allToolCalls: Array<{
        toolCall: { name: string; parameters: Record<string, unknown> };
        result: unknown;
      }> = [];

      for (let round = 0; round < 5; round++) {
        const result = await anthropic.completeWithTools({
          messages: currentMessages,
          system: body.system,
          tools: CRM_TOOLS,
        });

        if (!result.toolCalls || result.toolCalls.length === 0) {
          finalText = result.text;
          break;
        }

        const roundResults: Array<{ id: string; name: string; result: unknown }> = [];
        for (const toolCall of result.toolCalls) {
          const toolResult = await executeToolCall(toolCall.name, toolCall.parameters, {
            organizationId,
            userId,
          });
          roundResults.push({ id: toolCall.id!, name: toolCall.name, result: toolResult });
          allToolCalls.push({ toolCall, result: toolResult });
        }

        currentMessages = [
          ...currentMessages,
          {
            role: 'assistant',
            content: [
              ...(result.text ? [{ type: 'text', text: result.text }] : []),
              ...result.toolCalls.map((tc) => ({
                type: 'tool_use',
                id: tc.id,
                name: tc.name,
                input: tc.parameters,
              })),
            ],
          },
          {
            role: 'user',
            content: roundResults.map((rr) => ({
              type: 'tool_result',
              tool_use_id: rr.id,
              content: JSON.stringify(rr.result),
            })),
          },
        ];
      }

      await conversationService.addMessage({
        conversationId: conversation.id,
        role: 'assistant',
        content: finalText,
        tokensUsed: Math.ceil(finalText.length / 4),
      });

      return sendSuccess(reply, {
        conversationId: conversation.id,
        message: finalText,
        toolCalls: allToolCalls,
      });
    }
  );

  // Streaming chat endpoint (SSE)
  app.post(
    '/api/ai/chat/stream',
    {
      preHandler: [requireAuth, requireTenantContext(), requireFeatureFlag('ai-assistant')],
      config: { rateLimit: aiRateLimit },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const body = streamChatSchema.parse(request.body);

      // Manually set CORS headers since we are hijacking the reply
      const origin = request.headers.origin;
      if (origin) {
        reply.header('Access-Control-Allow-Origin', origin);
        reply.header('Access-Control-Allow-Credentials', 'true');
      }

      reply
        .code(200)
        .header('Content-Type', 'text/event-stream')
        .header('Cache-Control', 'no-cache, no-transform')
        .header('Connection', 'keep-alive')
        .header('X-Accel-Buffering', 'no');

      reply.hijack();
      reply.raw.flushHeaders();

      const send = (event: string, data: object) => {
        reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      try {
        await streamHandler(
          {
            message: body.message,
            conversationId: body.conversationId ?? undefined,
            organizationId,
            userId,
          },
          send
        );
      } catch (err) {
        try {
          send('error', { message: 'An error occurred while processing your request. Please try again.' });
        } catch {
          /* stream may already be closed */
        }
      } finally {
        reply.raw.end();
      }
    }
  );

  // List conversations
  app.get(
    '/api/ai/conversations',
    {
      preHandler: [requireAuth, requireTenantContext(), requireFeatureFlag('ai-assistant')],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { limit = 20 } = request.query as any;

      const conversations = await conversationService.listConversations(
        organizationId,
        userId,
        Number(limit)
      );

      return sendSuccess(reply, conversations);
    }
  );

  // Get conversation messages
  app.get(
    '/api/ai/conversations/:id/messages',
    {
      preHandler: [requireAuth, requireTenantContext(), requireFeatureFlag('ai-assistant')],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const conversation = await conversationService.getConversation(id);
      if (!conversation || conversation.organizationId !== organizationId) {
        return reply.status(403).send({ error: { message: 'Forbidden' } });
      }

      const messages = await conversationService.getMessages(id, 100);
      return sendSuccess(reply, messages);
    }
  );
}
