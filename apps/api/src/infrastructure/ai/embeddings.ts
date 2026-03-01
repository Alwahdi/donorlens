/**
 * Vector Embeddings Service
 *
 * For semantic search, similarity, and RAG
 */

import OpenAI from 'openai';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';
import { pool } from '../database/client.js';

// =============================================================================
// Types
// =============================================================================

export interface EmbeddingResult {
  embedding: number[];
  tokens: number;
}

export interface SimilarityResult<T = unknown> {
  id: string;
  similarity: number;
  data: T;
}

// =============================================================================
// Embeddings Service
// =============================================================================

class EmbeddingsService {
  private _client: OpenAI | null = null;
  private model: string = 'text-embedding-3-small';

  private get client(): OpenAI {
    if (!this._client) {
      if (!env.OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is not configured');
      }
      this._client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    }
    return this._client;
  }

  /**
   * Generate embedding for text
   */
  async embed(text: string): Promise<EmbeddingResult> {
    try {
      const response = await this.client.embeddings.create({
        model: this.model,
        input: text,
      });

      return {
        embedding: response.data[0].embedding,
        tokens: response.usage.total_tokens,
      };
    } catch (error) {
      logger.error({ err: error }, 'Embedding generation failed');
      throw error;
    }
  }

  /**
   * Generate embeddings for multiple texts (batch)
   */
  async embedBatch(texts: string[]): Promise<EmbeddingResult[]> {
    try {
      const response = await this.client.embeddings.create({
        model: this.model,
        input: texts,
      });

      return response.data.map((item) => ({
        embedding: item.embedding,
        tokens: response.usage.total_tokens / texts.length, // Approximate per text
      }));
    } catch (error) {
      logger.error({ err: error }, 'Batch embedding generation failed');
      throw error;
    }
  }

  /**
   * Find similar items using cosine similarity
   * Requires pgvector extension
   */
  async findSimilar<T = unknown>(
    table: string,
    embedding: number[],
    limit: number = 10,
    threshold: number = 0.7
  ): Promise<SimilarityResult<T>[]> {
    try {
      // Using pgvector's <=> operator for cosine distance
      const result = await pool.query<{
        id: string;
        similarity: number;
        data: T;
      }>(
        `SELECT
          id,
          1 - (embedding <=> $1::vector) as similarity,
          row_to_json(${table}.*) as data
         FROM ${table}
         WHERE 1 - (embedding <=> $1::vector) >= $2
         ORDER BY embedding <=> $1::vector
         LIMIT $3`,
        [`[${embedding.join(',')}]`, threshold, limit]
      );

      return result.rows.map((row) => ({
        id: row.id,
        similarity: row.similarity,
        data: row.data,
      }));
    } catch (error) {
      logger.error({ err: error, table }, 'Similarity search failed');
      throw error;
    }
  }
}

export const embeddings = new EmbeddingsService();
export const embeddingsService = embeddings; // Alias for consistency
