/**
 * AI Conversation Management
 *
 * Stores and manages AI chat conversations
 */

import { pool } from '../database/client.js';
import { cache } from '../cache/redis.js';

// =============================================================================
// Types
// =============================================================================

export interface Conversation {
  id: string;
  organizationId: string;
  userId: string;
  title: string;
  context: Record<string, unknown>;
  messageCount: number;
  isArchived: boolean;
  archivedAt: Date | null;
  isDeleted: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: Record<string, unknown>;
  tokensUsed?: number;
  modelTier?: string;
  modelName?: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  createdAt: Date;
}

// =============================================================================
// Row mapping
// =============================================================================

interface ConversationRow {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  context: Record<string, unknown>;
  message_count: number;
  is_archived: boolean;
  archived_at: Date | null;
  is_deleted: boolean;
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapConversationRow(row: ConversationRow): Conversation {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    title: row.title,
    context: row.context,
    messageCount: row.message_count ?? 0,
    isArchived: row.is_archived ?? false,
    archivedAt: row.archived_at,
    isDeleted: row.is_deleted ?? false,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// =============================================================================
// Conversation Service
// =============================================================================

class ConversationService {
  /**
   * Create new conversation
   */
  async createConversation(data: {
    organizationId: string;
    userId: string;
    title?: string;
    context?: Record<string, unknown>;
  }): Promise<Conversation> {
    const result = await pool.query<ConversationRow>(
      `INSERT INTO ai_conversations (organization_id, user_id, title, context)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        data.organizationId,
        data.userId,
        data.title || 'New Conversation',
        JSON.stringify(data.context || {}),
      ]
    );

    const row = result.rows[0];
    return mapConversationRow(row);
  }

  /**
   * Add message to conversation
   */
  async addMessage(data: {
    conversationId: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    metadata?: Record<string, unknown>;
    tokensUsed?: number;
    modelTier?: string;
    modelName?: string;
    inputTokens?: number;
    outputTokens?: number;
    costUsd?: number;
  }): Promise<Message> {
    const result = await pool.query<{
      id: string;
      conversation_id: string;
      role: string;
      content: string;
      metadata: Record<string, unknown> | null;
      tokens_used: number | null;
      model_tier: string | null;
      model_name: string | null;
      input_tokens: number | null;
      output_tokens: number | null;
      cost_usd: number | null;
      created_at: Date;
    }>(
      `INSERT INTO ai_messages (conversation_id, role, content, metadata, tokens_used, model_tier, model_name, input_tokens, output_tokens, cost_usd)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        data.conversationId,
        data.role,
        data.content,
        data.metadata ? JSON.stringify(data.metadata) : null,
        data.tokensUsed || null,
        data.modelTier || null,
        data.modelName || null,
        data.inputTokens || null,
        data.outputTokens || null,
        data.costUsd || null,
      ]
    );

    // Update conversation updated_at and message_count
    await pool.query(
      'UPDATE ai_conversations SET updated_at = NOW(), message_count = message_count + 1 WHERE id = $1',
      [data.conversationId]
    );

    // Invalidate cache
    await cache.del(`conversation:${data.conversationId}:messages`);

    const row = result.rows[0];
    return {
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role as 'user' | 'assistant' | 'system',
      content: row.content,
      metadata: row.metadata || undefined,
      tokensUsed: row.tokens_used || undefined,
      modelTier: row.model_tier || undefined,
      modelName: row.model_name || undefined,
      inputTokens: row.input_tokens || undefined,
      outputTokens: row.output_tokens || undefined,
      costUsd: row.cost_usd != null ? Number(row.cost_usd) : undefined,
      createdAt: row.created_at,
    };
  }

  /**
   * Get conversation history
   */
  async getMessages(conversationId: string, limit: number = 50): Promise<Message[]> {
    // Check cache first
    const cacheKey = `conversation:${conversationId}:messages`;
    const cached = await cache.get<Message[]>(cacheKey);
    if (cached) return cached;

    const result = await pool.query<{
      id: string;
      conversation_id: string;
      role: string;
      content: string;
      metadata: Record<string, unknown> | null;
      tokens_used: number | null;
      created_at: Date;
    }>(
      `SELECT * FROM ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC
       LIMIT $2`,
      [conversationId, limit]
    );

    const messages = result.rows.map((row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      role: row.role as 'user' | 'assistant' | 'system',
      content: row.content,
      metadata: row.metadata || undefined,
      tokensUsed: row.tokens_used || undefined,
      createdAt: row.created_at,
    }));

    // Cache for 5 minutes
    await cache.set(cacheKey, messages, 300);

    return messages;
  }

  /**
   * Get conversation
   */
  async getConversation(id: string): Promise<Conversation | null> {
    const result = await pool.query<ConversationRow>(
      'SELECT * FROM ai_conversations WHERE id = $1 AND is_deleted = FALSE',
      [id]
    );
    if (result.rows.length === 0) return null;
    return mapConversationRow(result.rows[0]);
  }

  /**
   * List conversations for user
   */
  async listConversations(
    organizationId: string,
    userId: string,
    limit: number = 20,
    options?: { archived?: boolean }
  ): Promise<Conversation[]> {
    const isArchived = options?.archived ?? false;
    const result = await pool.query<ConversationRow>(
      `SELECT * FROM ai_conversations
       WHERE organization_id = $1 AND user_id = $2
         AND is_deleted = FALSE AND is_archived = $4
       ORDER BY updated_at DESC
       LIMIT $3`,
      [organizationId, userId, limit, isArchived]
    );
    return result.rows.map(mapConversationRow);
  }

  /**
   * Soft-delete a conversation
   */
  async deleteConversation(id: string, organizationId: string): Promise<boolean> {
    const result = await pool.query(
      `UPDATE ai_conversations
       SET is_deleted = TRUE, deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND is_deleted = FALSE`,
      [id, organizationId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Update conversation title
   */
  async updateConversationTitle(
    id: string,
    organizationId: string,
    title: string
  ): Promise<boolean> {
    const result = await pool.query(
      `UPDATE ai_conversations
       SET title = $3, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND is_deleted = FALSE`,
      [id, organizationId, title]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Unarchive a conversation
   */
  async unarchiveConversation(id: string, organizationId: string): Promise<boolean> {
    const result = await pool.query(
      `UPDATE ai_conversations
       SET is_archived = FALSE, archived_at = NULL, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND is_deleted = FALSE AND is_archived = TRUE`,
      [id, organizationId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Archive a conversation
   */
  async archiveConversation(id: string, organizationId: string): Promise<boolean> {
    const result = await pool.query(
      `UPDATE ai_conversations
       SET is_archived = TRUE, archived_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND is_deleted = FALSE`,
      [id, organizationId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Auto-archive stale conversations (no activity for 30 days)
   */
  async archiveStaleConversations(): Promise<number> {
    const result = await pool.query(
      `UPDATE ai_conversations
       SET is_archived = TRUE, archived_at = NOW()
       WHERE is_archived = FALSE AND is_deleted = FALSE
         AND updated_at < NOW() - INTERVAL '30 days'`
    );
    return result.rowCount ?? 0;
  }

  /**
   * Hard-delete archived conversations older than 90 days
   */
  async purgeOldConversations(): Promise<number> {
    // Delete messages first (FK constraint)
    await pool.query(
      `DELETE FROM ai_messages WHERE conversation_id IN (
         SELECT id FROM ai_conversations
         WHERE is_deleted = TRUE AND deleted_at < NOW() - INTERVAL '90 days'
       )`
    );
    const result = await pool.query(
      `DELETE FROM ai_conversations
       WHERE is_deleted = TRUE AND deleted_at < NOW() - INTERVAL '90 days'`
    );
    return result.rowCount ?? 0;
  }
}

export const conversations = new ConversationService();
export const conversationService = conversations; // Alias for consistency
