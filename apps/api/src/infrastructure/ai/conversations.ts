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
  createdAt: Date;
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
    const result = await pool.query<{
      id: string;
      organization_id: string;
      user_id: string;
      title: string;
      context: Record<string, unknown>;
      created_at: Date;
      updated_at: Date;
    }>(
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
    return {
      id: row.id,
      organizationId: row.organization_id,
      userId: row.user_id,
      title: row.title,
      context: row.context,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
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
  }): Promise<Message> {
    const result = await pool.query<{
      id: string;
      conversation_id: string;
      role: string;
      content: string;
      metadata: Record<string, unknown> | null;
      tokens_used: number | null;
      created_at: Date;
    }>(
      `INSERT INTO ai_messages (conversation_id, role, content, metadata, tokens_used)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        data.conversationId,
        data.role,
        data.content,
        data.metadata ? JSON.stringify(data.metadata) : null,
        data.tokensUsed || null,
      ]
    );

    // Update conversation updated_at
    await pool.query('UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1', [
      data.conversationId,
    ]);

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
    const result = await pool.query<{
      id: string;
      organization_id: string;
      user_id: string;
      title: string;
      context: Record<string, unknown>;
      created_at: Date;
      updated_at: Date;
    }>('SELECT * FROM ai_conversations WHERE id = $1', [id]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      organizationId: row.organization_id,
      userId: row.user_id,
      title: row.title,
      context: row.context,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * List conversations for user
   */
  async listConversations(
    organizationId: string,
    userId: string,
    limit: number = 20
  ): Promise<Conversation[]> {
    const result = await pool.query<{
      id: string;
      organization_id: string;
      user_id: string;
      title: string;
      context: Record<string, unknown>;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT * FROM ai_conversations
       WHERE organization_id = $1 AND user_id = $2
       ORDER BY updated_at DESC
       LIMIT $3`,
      [organizationId, userId, limit]
    );

    return result.rows.map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      userId: row.user_id,
      title: row.title,
      context: row.context,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }
}

export const conversations = new ConversationService();
export const conversationService = conversations; // Alias for consistency
