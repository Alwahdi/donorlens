/**
 * Donix Streaming Handler
 *
 * Agentic streaming loop: drives streamWithTools(), executes tool calls,
 * persists messages, and emits SSE events via a send callback.
 */

import { groq } from '../../infrastructure/ai/providers/groq.js';
import type { AIMessage } from '../../infrastructure/ai/providers/anthropic.js';
import { conversationService } from '../../infrastructure/ai/conversations.js';
import { executeToolCall, CRM_TOOLS } from '../../infrastructure/ai/agent-tools.js';
import { logger } from '../../infrastructure/observability/logger.js';

const DONIX_SYSTEM = `You are Donix, the AI co-pilot for DonorLens. You help fundraising teams understand their donors, track campaigns, and take action. You have access to real CRM data through tools. Be concise, helpful, and proactive. When you use tools, briefly explain what you found. Use plain language.

IMPORTANT: Always use the provided tools via the standard function calling interface. Never output raw XML or function tags in your response text.`;

const TOOL_LABELS: Record<string, string> = {
  search_contacts: 'Searching donors',
  get_contact_details: 'Loading contact',
  create_contact: 'Creating contact',
  get_donation_stats: 'Fetching stats',
  search_campaigns: 'Searching campaigns',
  get_donor_insights: 'Analyzing donor',
  segment_contacts: 'Building segment',
  draft_personalized_email: 'Drafting email',
  send_email: 'Sending email',
  create_task: 'Creating task',
  create_segment: 'Saving segment',
  log_interaction: 'Logging interaction',
  update_contact: 'Updating contact',
  create_donation: 'Recording donation',
};

export async function streamHandler(
  params: {
    message: string;
    conversationId?: string;
    organizationId: string;
    userId: string;
  },
  send: (event: string, data: object) => void
): Promise<void> {
  const { message, conversationId: incomingConvId, organizationId, userId } = params;

  // Create or resume conversation
  let conversation;
  if (incomingConvId) {
    conversation = await conversationService.getConversation(incomingConvId);
  }
  if (!conversation) {
    conversation = await conversationService.createConversation({
      organizationId,
      userId,
      title: message.substring(0, 100),
      context: {},
    });
  }

  send('chat_start', { conversationId: conversation.id });

  // Save user message (heuristic token count — no input usage available yet)
  await conversationService.addMessage({
    conversationId: conversation.id,
    role: 'user',
    content: message,
    tokensUsed: Math.ceil(message.length / 4),
  });

  // Build message history for API call
  const history = await conversationService.getMessages(conversation.id, 20);
  const formattedMessages: AIMessage[] = history.map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  // Agentic loop: may do multiple rounds if tools are used
  let currentMessages: AIMessage[] = formattedMessages;
  let finalText = '';
  let finalOutputTokens = 0;
  let round = 0;
  const maxRounds = 5;

  while (round < maxRounds) {
    round++;
    let roundText = '';
    const roundToolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];
    const toolResults: Array<{ toolCallId: string; toolName: string; result: unknown }> = [];
    let roundOutputTokens = 0;

    try {
      for await (const event of groq.streamWithTools({
        messages: currentMessages,
        system: DONIX_SYSTEM,
        tools: CRM_TOOLS,
      })) {
        if (event.type === 'text_delta') {
          roundText += event.text;
          send('text_delta', { text: event.text });
        } else if (event.type === 'tools_ready') {
          roundToolCalls.push(...event.calls);

          for (const call of event.calls) {
            const label = TOOL_LABELS[call.name] ?? call.name;
            send('tool_start', { id: call.id, name: call.name, label });

            let result: unknown;
            try {
              result = await executeToolCall(call.name, call.input, { organizationId, userId });
            } catch (err) {
              logger.error({ err, toolName: call.name }, 'Tool execution failed');
              result = { error: 'Tool execution failed. Please try again.' };
            }

            send('tool_end', { id: call.id, result });
            toolResults.push({ toolCallId: call.id, toolName: call.name, result });
          }
        } else if (event.type === 'done') {
          if (event.usage) {
            roundOutputTokens = event.usage.outputTokens;
          }
        }
      }
    } catch (err) {
      logger.error({ err }, 'Groq round failed — falling back to text-only response');
      // Fall back to a no-tools call so the user gets something
      if (!finalText) {
        for await (const event of groq.streamWithTools({
          messages: currentMessages,
          system: DONIX_SYSTEM,
        })) {
          if (event.type === 'text_delta') {
            roundText += event.text;
            send('text_delta', { text: event.text });
          }
        }
      }
      if (roundText) finalText += roundText;
      break;
    }

    if (roundText) {
      finalText += roundText;
    }
    finalOutputTokens += roundOutputTokens;

    if (toolResults.length === 0) {
      break;
    }

    currentMessages = [
      ...currentMessages,
      {
        role: 'assistant',
        content: roundText || '',
        tool_calls: roundToolCalls.map((c) => ({
          id: c.id,
          type: 'function' as const,
          function: { name: c.name, arguments: JSON.stringify(c.input) },
        })),
      },
      ...toolResults.map((tr) => ({
        role: 'tool' as const,
        tool_call_id: tr.toolCallId,
        content: JSON.stringify(tr.result),
      })),
    ];
  }

  // Persist final assistant message with real output token count
  if (finalText) {
    await conversationService.addMessage({
      conversationId: conversation.id,
      role: 'assistant',
      content: finalText,
      tokensUsed: finalOutputTokens || Math.ceil(finalText.length / 4),
    });
  }

  send('chat_done', { conversationId: conversation.id });
}
