import { Job } from 'bull';
import { queues } from '../queues.js';
import { pool } from '../../database/client.js';
import { logger } from '../../observability/logger.js';

queues.ai.process('summarize-stale-conversations', async (_job: Job) => {
  const result = await pool.query<{ id: string; organization_id: string }>(
    `SELECT c.id, c.organization_id
     FROM ai_conversations c
     LEFT JOIN conversation_summaries cs ON cs.conversation_id = c.id
     WHERE c.updated_at < now() - interval '5 minutes'
       AND (cs.id IS NULL OR cs.message_count < (
         SELECT count(*) FROM ai_messages WHERE conversation_id = c.id
       ))
     ORDER BY c.updated_at DESC
     LIMIT 20`
  );

  const conversations = result.rows;
  if (conversations.length === 0) return { summarized: 0 };

  let queued = 0;
  for (const conv of conversations) {
    await queues.ai.add('summarize-conversation', {
      conversationId: conv.id,
      organizationId: conv.organization_id,
    });
    queued++;
  }

  logger.info({ queued }, 'Queued stale conversations for summarization');
  return { queued };
});
