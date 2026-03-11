import { pool } from '../database/client.js';
import { embeddingsService } from './embeddings.js';
import { logger } from '../observability/logger.js';

export interface MemoryResult {
  source: string;
  content: string;
  similarity: number;
  entityType?: string;
  entityId?: string;
}

interface SearchOptions {
  sources?: string[];
  limit?: number;
  threshold?: number;
}

class MemoryService {
  async searchMemory(
    organizationId: string,
    query: string,
    options: SearchOptions = {}
  ): Promise<MemoryResult[]> {
    const { sources, limit = 10, threshold = 0.6 } = options;

    try {
      const { embedding } = await embeddingsService.embed(query);
      const vectorLiteral = `[${embedding.join(',')}]`;

      const queries: Promise<MemoryResult[]>[] = [];

      if (!sources || sources.includes('contacts')) {
        queries.push(this.searchContactEmbeddings(organizationId, vectorLiteral, threshold));
      }
      if (!sources || sources.includes('campaigns')) {
        queries.push(this.searchCampaignEmbeddings(organizationId, vectorLiteral, threshold));
      }
      if (!sources || sources.includes('documents')) {
        queries.push(this.searchDocumentEmbeddings(organizationId, vectorLiteral, threshold));
      }
      if (!sources || sources.includes('conversations')) {
        queries.push(this.searchConversationSummaries(organizationId, vectorLiteral, threshold));
      }

      const results = await Promise.all(queries);
      return results
        .flat()
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit);
    } catch (error) {
      logger.error({ err: error, organizationId }, 'Memory search failed');
      return [];
    }
  }

  async getRelevantConversations(
    organizationId: string,
    query: string,
    limit: number = 3
  ): Promise<MemoryResult[]> {
    try {
      const { embedding } = await embeddingsService.embed(query);
      const vectorLiteral = `[${embedding.join(',')}]`;
      return this.searchConversationSummaries(organizationId, vectorLiteral, 0.5, limit);
    } catch (error) {
      logger.error({ err: error, organizationId }, 'Conversation recall failed');
      return [];
    }
  }

  private async searchContactEmbeddings(
    organizationId: string,
    vectorLiteral: string,
    threshold: number
  ): Promise<MemoryResult[]> {
    const result = await pool.query<{
      similarity: number;
      contact_id: string;
      first_name: string;
      last_name: string;
      email: string;
    }>(
      `SELECT
        1 - (ce.embedding <=> $1::vector) AS similarity,
        ce.contact_id,
        c.first_name,
        c.last_name,
        c.email
       FROM contact_embeddings ce
       JOIN contacts c ON c.id = ce.contact_id
       WHERE c.organization_id = $2
         AND 1 - (ce.embedding <=> $1::vector) >= $3
       ORDER BY ce.embedding <=> $1::vector
       LIMIT 5`,
      [vectorLiteral, organizationId, threshold]
    );

    return result.rows.map((r) => ({
      source: 'contact',
      content: `Contact: ${r.first_name} ${r.last_name} (${r.email || 'no email'})`,
      similarity: Number(r.similarity),
      entityType: 'contact',
      entityId: r.contact_id,
    }));
  }

  private async searchCampaignEmbeddings(
    organizationId: string,
    vectorLiteral: string,
    threshold: number
  ): Promise<MemoryResult[]> {
    const result = await pool.query<{
      similarity: number;
      campaign_id: string;
      name: string;
      status: string;
    }>(
      `SELECT
        1 - (ce.embedding <=> $1::vector) AS similarity,
        ce.campaign_id,
        c.name,
        c.status
       FROM campaign_embeddings ce
       JOIN campaigns c ON c.id = ce.campaign_id
       WHERE c.organization_id = $2
         AND 1 - (ce.embedding <=> $1::vector) >= $3
       ORDER BY ce.embedding <=> $1::vector
       LIMIT 5`,
      [vectorLiteral, organizationId, threshold]
    );

    return result.rows.map((r) => ({
      source: 'campaign',
      content: `Campaign: ${r.name} (${r.status})`,
      similarity: Number(r.similarity),
      entityType: 'campaign',
      entityId: r.campaign_id,
    }));
  }

  private async searchDocumentEmbeddings(
    organizationId: string,
    vectorLiteral: string,
    threshold: number
  ): Promise<MemoryResult[]> {
    const result = await pool.query<{
      similarity: number;
      source_type: string;
      source_id: string;
      content: string;
    }>(
      `SELECT
        1 - (embedding <=> $1::vector) AS similarity,
        source_type,
        source_id,
        content
       FROM document_embeddings
       WHERE organization_id = $2
         AND 1 - (embedding <=> $1::vector) >= $3
       ORDER BY embedding <=> $1::vector
       LIMIT 5`,
      [vectorLiteral, organizationId, threshold]
    );

    return result.rows.map((r) => ({
      source: `document:${r.source_type}`,
      content: r.content.slice(0, 500),
      similarity: Number(r.similarity),
      entityType: r.source_type,
      entityId: r.source_id,
    }));
  }

  private async searchConversationSummaries(
    organizationId: string,
    vectorLiteral: string,
    threshold: number,
    limit: number = 5
  ): Promise<MemoryResult[]> {
    const result = await pool.query<{
      similarity: number;
      conversation_id: string;
      summary: string;
      key_topics: string[];
    }>(
      `SELECT
        1 - (embedding <=> $1::vector) AS similarity,
        conversation_id,
        summary,
        key_topics
       FROM conversation_summaries
       WHERE organization_id = $2
         AND 1 - (embedding <=> $1::vector) >= $3
       ORDER BY embedding <=> $1::vector
       LIMIT $4`,
      [vectorLiteral, organizationId, threshold, limit]
    );

    return result.rows.map((r) => ({
      source: 'conversation',
      content: `${r.summary} (topics: ${r.key_topics.join(', ')})`,
      similarity: Number(r.similarity),
      entityType: 'conversation',
      entityId: r.conversation_id,
    }));
  }
}

export const memoryService = new MemoryService();
