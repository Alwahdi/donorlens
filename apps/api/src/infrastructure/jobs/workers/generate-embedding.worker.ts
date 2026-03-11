import { Job } from 'bull';
import { queues } from '../queues.js';
import { embeddingsService } from '../../ai/embeddings.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

interface GenerateEmbeddingJob {
  entityType: 'contact' | 'campaign' | 'document';
  entityId: string;
  organizationId: string;
  content?: string;
  sourceType?: string;
}

queues.ai.process('generate-embedding', async (job: Job<GenerateEmbeddingJob>) => {
  const { entityType, entityId, organizationId } = job.data;

  logger.info({ entityType, entityId, jobId: job.id }, 'Generating embedding');

  try {
    let text = '';

    if (entityType === 'contact') {
      const contact = await db
        .selectFrom('contacts')
        .where('id', '=', entityId)
        .selectAll()
        .executeTakeFirst();

      if (!contact) {
        throw new Error(`Contact not found: ${entityId}`);
      }

      text = `${contact.first_name} ${contact.last_name} ${contact.email || ''}`.trim();
    } else if (entityType === 'campaign') {
      const campaign = await db
        .selectFrom('campaigns')
        .where('id', '=', entityId)
        .selectAll()
        .executeTakeFirst();

      if (!campaign) {
        throw new Error(`Campaign not found: ${entityId}`);
      }

      text = `${campaign.name} ${campaign.description || ''}`.trim();
    } else if (entityType === 'document') {
      if (!job.data.content) {
        throw new Error(`Document content is required for entityId: ${entityId}`);
      }
      text = job.data.content;
    }

    const result = await embeddingsService.embed(text);

    const contentHash = (embeddingsService as any).hashContent(text);

    if (entityType === 'document') {
      const { pool: dbPool } = await import('../../database/client.js');
      await dbPool.query(
        `INSERT INTO document_embeddings (organization_id, source_type, source_id, content, embedding, content_hash)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (source_type, source_id) DO UPDATE SET
           content = EXCLUDED.content,
           embedding = EXCLUDED.embedding,
           content_hash = EXCLUDED.content_hash,
           updated_at = now()`,
        [
          organizationId,
          job.data.sourceType || 'note',
          entityId,
          text.slice(0, 10000),
          `[${result.embedding.join(',')}]`,
          contentHash,
        ]
      );
    } else {
      const table = entityType === 'contact' ? 'contact_embeddings' : 'campaign_embeddings';

      await db
        .insertInto(table as any)
        .values({
          [`${entityType}_id`]: entityId,
          embedding: JSON.stringify(result.embedding),
          content_hash: contentHash,
          updated_at: new Date(),
        } as any)
        .onConflict((oc) =>
          oc.column(`${entityType}_id` as any).doUpdateSet({
            embedding: JSON.stringify(result.embedding),
            content_hash: contentHash,
            updated_at: new Date(),
          } as any)
        )
        .execute();
    }

    logger.info({ entityType, entityId, jobId: job.id }, 'Embedding generated');

    return { entityId, dimensions: result.embedding.length };
  } catch (error) {
    logger.error({ error, entityType, entityId }, 'Failed to generate embedding');
    throw error;
  }
});
