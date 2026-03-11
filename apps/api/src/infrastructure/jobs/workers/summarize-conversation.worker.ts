import { Job } from 'bull';
import { queues } from '../queues.js';
import { pool } from '../../database/client.js';
import { embeddingsService } from '../../ai/embeddings.js';
import { anthropic } from '../../ai/providers/anthropic.js';
import { logger } from '../../observability/logger.js';

interface SummarizeConversationJob {
  conversationId: string;
  organizationId: string;
}

queues.ai.process('summarize-conversation', async (job: Job<SummarizeConversationJob>) => {
  const { conversationId, organizationId } = job.data;

  logger.info({ conversationId, jobId: job.id }, 'Summarizing conversation');

  try {
    const messagesResult = await pool.query<{
      role: string;
      content: string;
    }>(
      `SELECT m.role, m.content
       FROM ai_messages m
       JOIN ai_conversations c ON c.id = m.conversation_id
       WHERE m.conversation_id = $1 AND c.organization_id = $2
       ORDER BY m.created_at ASC`,
      [conversationId, organizationId]
    );

    const messages = messagesResult.rows;
    if (messages.length < 3) {
      logger.info({ conversationId }, 'Skipping summarization — fewer than 3 messages');
      return { skipped: true };
    }

    const transcript = messages.map((m) => `${m.role}: ${m.content.slice(0, 500)}`).join('\n');

    const summaryText = await anthropic.complete({
      messages: [
        {
          role: 'user',
          content: `Summarize this CRM assistant conversation. Return ONLY valid JSON with these keys:
- "summary": a concise paragraph (2-3 sentences) of what was discussed and any actions taken
- "key_topics": array of 3-5 short topic strings (e.g., "donor retention", "year-end campaign")
- "entity_references": array of objects with "type" (contact/campaign/donation/event) and "name" fields for any entities mentioned

Conversation:
${transcript.slice(0, 3000)}`,
        },
      ],
      maxTokens: 512,
      temperature: 0.3,
    });

    let parsed: { summary: string; key_topics: string[]; entity_references: unknown[] };
    try {
      const jsonMatch = summaryText.match(/\{[\s\S]*\}/);
      parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    } catch {
      parsed = null as any;
    }

    if (!parsed?.summary) {
      logger.warn({ conversationId }, 'Failed to parse conversation summary');
      return { error: 'parse_failed' };
    }

    const { embedding } = await embeddingsService.embed(parsed.summary);

    const convResult = await pool.query<{ user_id: string }>(
      'SELECT user_id FROM ai_conversations WHERE id = $1',
      [conversationId]
    );
    const userId = convResult.rows[0]?.user_id;

    await pool.query(
      `INSERT INTO conversation_summaries (
        organization_id, conversation_id, user_id, summary,
        key_topics, entity_references, embedding, message_count
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (conversation_id) DO UPDATE SET
        summary = EXCLUDED.summary,
        key_topics = EXCLUDED.key_topics,
        entity_references = EXCLUDED.entity_references,
        embedding = EXCLUDED.embedding,
        message_count = EXCLUDED.message_count`,
      [
        organizationId,
        conversationId,
        userId,
        parsed.summary,
        parsed.key_topics || [],
        JSON.stringify(parsed.entity_references || []),
        `[${embedding.join(',')}]`,
        messages.length,
      ]
    );

    logger.info(
      { conversationId, messageCount: messages.length, jobId: job.id },
      'Conversation summarized'
    );

    return { conversationId, messageCount: messages.length };
  } catch (error) {
    logger.error({ error, conversationId }, 'Failed to summarize conversation');
    throw error;
  }
});
