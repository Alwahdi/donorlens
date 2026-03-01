import { Job } from 'bull';
import { queues } from '../queues.js';
import { embeddingsService } from '../../ai/embeddings.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

interface GenerateEmbeddingJob {
  entityType: 'contact' | 'campaign';
  entityId: string;
  organizationId: string;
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
    }

    const result = await embeddingsService.embed(text);

    // Store embedding
    const contentHash = (embeddingsService as any).hashContent(text);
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

    logger.info({ entityType, entityId, jobId: job.id }, 'Embedding generated');

    return { entityId, dimensions: result.embedding.length };
  } catch (error) {
    logger.error({ error, entityType, entityId }, 'Failed to generate embedding');
    throw error;
  }
});
