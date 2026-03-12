import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { anthropic } from '../../infrastructure/ai/providers/anthropic.js';
import { conversationService } from '../../infrastructure/ai/conversations.js';
import { executeToolCall, CRM_TOOLS } from '../../infrastructure/ai/tools/index.js';
import { streamHandler } from './stream-handler.js';
import {
  aiRateLimit,
  aiUserRateLimit,
  aiStreamRateLimit,
} from '../../infrastructure/http/rate-limit-enhanced.js';
import { usageQuotaService } from '../../infrastructure/ai/usage-quota.js';
import { streamLimiter } from '../../infrastructure/ai/stream-limiter.js';
import { z } from 'zod';

const chatSchema = z.object({
  message: z.string().min(1),
  conversationId: z.string().uuid().nullish(),
  system: z.string().optional(),
});

const streamChatSchema = z.object({
  message: z.string().min(1),
  conversationId: z.string().uuid().nullish(),
  context: z
    .object({
      pagePath: z.string().optional(),
      entityType: z.string().optional(),
      entityId: z.string().optional(),
      module: z.string().optional(),
      action: z.string().optional(),
    })
    .optional(),
});

export async function aiRoutes(app: FastifyInstance) {
  // Chat endpoint (non-streaming)
  app.post(
    '/api/ai/chat',
    {
      preHandler: [requireAuth, requireTenantContext()],
      config: { rateLimit: aiUserRateLimit },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const body = chatSchema.parse(request.body);

      // Quota check
      const quota = await usageQuotaService.checkQuota(organizationId, userId);
      if (!quota.allowed) {
        return reply.code(429).send({
          error: 'AI usage quota exceeded',
          message:
            quota.userPercentUsed >= 1
              ? 'You have reached your daily AI usage limit. Please try again tomorrow.'
              : 'Your organization has reached its monthly AI usage limit.',
          usage: {
            userTokensUsed: quota.userTokensUsed,
            userTokenLimit: quota.userTokenLimit,
            orgTokensUsed: quota.orgTokensUsed,
            orgTokenLimit: quota.orgTokenLimit,
          },
        });
      }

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
      preHandler: [requireAuth, requireTenantContext()],
      config: { rateLimit: aiStreamRateLimit },
    },
    async (request, reply) => {
      let body;
      try {
        const { organizationId, userId } = request.tenant!;
        body = streamChatSchema.parse(request.body);

        // Quota check (before hijack so we can still send normal HTTP response)
        const quota = await usageQuotaService.checkQuota(organizationId, userId);
        if (!quota.allowed) {
          return reply.code(429).send({
            error: 'AI usage quota exceeded',
            message:
              quota.userPercentUsed >= 1
                ? 'You have reached your daily AI usage limit. Please try again tomorrow.'
                : 'Your organization has reached its monthly AI usage limit.',
            usage: {
              userTokensUsed: quota.userTokensUsed,
              userTokenLimit: quota.userTokenLimit,
              orgTokensUsed: quota.orgTokensUsed,
              orgTokenLimit: quota.orgTokenLimit,
            },
          });
        }

        // Concurrent stream limit
        const streamSlot = await streamLimiter.acquire(userId);
        if (!streamSlot.allowed) {
          return reply.code(429).send({
            error: 'Too many concurrent streams',
            message: `You already have ${streamSlot.activeCount} active AI conversations. Please wait for one to finish.`,
          });
        }

        reply.hijack();

        // Set headers directly on raw response since we hijacked
        // Validate origin against the same allowlist used by the CORS plugin
        const origin = request.headers.origin;
        const allowedOrigins = new Set(
          [
            'http://localhost:3000',
            'http://localhost:3002',
            'http://localhost:3003',
            process.env.FRONTEND_URL,
            process.env.ORG_WEB_URL,
            ...(process.env.CORS_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
            ...(process.env.ALLOWED_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
          ].filter(Boolean)
        );
        const validOrigin = origin && allowedOrigins.has(origin) ? origin : undefined;

        reply.raw.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
          'X-AI-Quota-User': `${quota.userTokensUsed}/${quota.userTokenLimit}`,
          'X-AI-Quota-Org': `${quota.orgTokensUsed}/${quota.orgTokenLimit}`,
          ...(validOrigin
            ? {
                'Access-Control-Allow-Origin': validOrigin,
                'Access-Control-Allow-Credentials': 'true',
              }
            : {}),
        });

        const keepaliveInterval = setInterval(() => {
          try {
            reply.raw.write(': ping\n\n');
          } catch {
            clearInterval(keepaliveInterval);
          }
        }, 15_000);

        const send = (event: string, data: object) => {
          const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          const canWrite = reply.raw.write(chunk);
          if (!canWrite) {
            request.log.warn('SSE backpressure detected — client reading slowly');
          }
        };

        if (quota.warning) {
          send('quota_warning', {
            message: quota.warning,
            userPercent: quota.userPercentUsed,
            orgPercent: quota.orgPercentUsed,
          });
        }

        try {
          await streamHandler(
            {
              message: body.message,
              conversationId: body.conversationId ?? undefined,
              organizationId,
              userId,
              context: body.context,
            },
            send
          );
        } catch (err: any) {
          request.log.error({ err, message: body.message }, 'Stream handler error');
          try {
            send('error', {
              message: 'An error occurred while processing your request. Please try again.',
            });
          } catch {
            /* stream may already be closed */
          }
        } finally {
          clearInterval(keepaliveInterval);
          streamLimiter.release(userId, streamSlot.streamId).catch(() => {});
          reply.raw.end();
        }
      } catch (err: any) {
        request.log.error({ err, body: request.body }, 'AI stream pre-handler error');
        if (!reply.sent) {
          return reply.code(500).send({ error: 'Internal server error', message: err?.message });
        }
      }
    }
  );

  // List conversations
  app.get(
    '/api/ai/conversations',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { limit = 20, archived } = request.query as any;

      const conversations = await conversationService.listConversations(
        organizationId,
        userId,
        Number(limit),
        { archived: archived === 'true' }
      );

      return sendSuccess(reply, conversations);
    }
  );

  // Get conversation messages
  app.get(
    '/api/ai/conversations/:id/messages',
    {
      preHandler: [requireAuth, requireTenantContext()],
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

  // Delete conversation (soft delete)
  app.delete(
    '/api/ai/conversations/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const deleted = await conversationService.deleteConversation(id, organizationId);
      if (!deleted) {
        return reply.status(404).send({ error: { message: 'Conversation not found' } });
      }
      return reply.status(204).send();
    }
  );

  // Rename conversation
  app.patch(
    '/api/ai/conversations/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { title } = z.object({ title: z.string().min(1).max(200) }).parse(request.body);

      const updated = await conversationService.updateConversationTitle(id, organizationId, title);
      if (!updated) {
        return reply.status(404).send({ error: { message: 'Conversation not found' } });
      }
      return sendSuccess(reply, { id, title });
    }
  );

  // Archive conversation
  app.post(
    '/api/ai/conversations/:id/archive',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const archived = await conversationService.archiveConversation(id, organizationId);
      if (!archived) {
        return reply.status(404).send({ error: { message: 'Conversation not found' } });
      }
      return sendSuccess(reply, { archived: true });
    }
  );

  // Unarchive conversation
  app.post(
    '/api/ai/conversations/:id/unarchive',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const unarchived = await conversationService.unarchiveConversation(id, organizationId);
      if (!unarchived) {
        return reply
          .status(404)
          .send({ error: { message: 'Conversation not found or not archived' } });
      }
      return sendSuccess(reply, { archived: false });
    }
  );
}
