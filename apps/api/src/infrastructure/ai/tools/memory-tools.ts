import { z } from 'zod';
import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';
import { memoryService } from '../memory-service.js';

const SCHEMAS: Record<string, z.ZodSchema> = {
  semantic_search: z.object({
    query: z.string().min(1, 'Search query is required'),
    sources: z.array(z.enum(['contacts', 'campaigns', 'documents', 'conversations'])).optional(),
    limit: z.number().int().min(1).max(20).default(10).optional(),
  }),
  recall_conversations: z.object({
    query: z.string().min(1, 'Search query is required'),
    limit: z.number().int().min(1).max(10).default(3).optional(),
  }),
};

const TOOL_NAMES = Object.keys(SCHEMAS);

const TOOLS: AITool[] = [
  {
    name: 'semantic_search',
    description:
      'Search organizational memory by meaning. Finds relevant contacts, campaigns, documents, and past conversations using semantic similarity.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Natural language search query' },
        sources: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['contacts', 'campaigns', 'documents', 'conversations'],
          },
          description: 'Filter to specific sources (default: all)',
        },
        limit: { type: 'number', description: 'Maximum results to return (default: 10)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'recall_conversations',
    description:
      'Recall past AI conversations relevant to a topic. Use this to remember what was discussed before about a donor, campaign, or topic.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Topic or question to recall conversations about' },
        limit: { type: 'number', description: 'Maximum conversations to recall (default: 3)' },
      },
      required: ['query'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'semantic_search': {
      const {
        query,
        sources,
        limit = 10,
      } = params as {
        query: string;
        sources?: string[];
        limit?: number;
      };
      const results = await memoryService.searchMemory(context.organizationId, query, {
        sources,
        limit,
      });
      return {
        count: results.length,
        results: results.map((r) => ({
          source: r.source,
          content: r.content,
          similarity: Math.round(r.similarity * 100) / 100,
          entityType: r.entityType,
          entityId: r.entityId,
        })),
      };
    }

    case 'recall_conversations': {
      const { query, limit = 3 } = params as { query: string; limit?: number };
      const results = await memoryService.getRelevantConversations(
        context.organizationId,
        query,
        limit
      );
      return {
        count: results.length,
        conversations: results.map((r) => ({
          summary: r.content,
          similarity: Math.round(r.similarity * 100) / 100,
          conversationId: r.entityId,
        })),
      };
    }

    default:
      throw new Error(`Unknown memory tool: ${toolName}`);
  }
}

export const memoryTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
