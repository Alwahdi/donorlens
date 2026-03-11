import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';
import {
  getEntityRelationships,
  findConnections,
  getInfluenceMap,
} from '../../../modules/ai-intelligence/relationship-builder.js';

const TOOL_NAMES = ['get_entity_relationships', 'find_connections', 'get_influence_map'];

const TOOLS: AITool[] = [
  {
    name: 'get_entity_relationships',
    description:
      'Get relationships for an entity in the relationship graph. Returns connected donors, campaigns, events, and their relationship types and strengths.',
    input_schema: {
      type: 'object',
      properties: {
        entityType: { type: 'string', description: 'Entity type: contact, campaign, event' },
        entityId: { type: 'string', description: 'UUID of the entity' },
        depth: { type: 'number', description: 'How many hops to traverse (1-3, default 1)' },
      },
      required: ['entityType', 'entityId'],
    },
  },
  {
    name: 'find_connections',
    description:
      'Find the shortest path of relationships connecting two entities. Useful for discovering how a donor is related to a campaign or another donor.',
    input_schema: {
      type: 'object',
      properties: {
        sourceType: { type: 'string', description: 'Source entity type' },
        sourceId: { type: 'string', description: 'Source entity UUID' },
        targetType: { type: 'string', description: 'Target entity type' },
        targetId: { type: 'string', description: 'Target entity UUID' },
      },
      required: ['sourceType', 'sourceId', 'targetType', 'targetId'],
    },
  },
  {
    name: 'get_influence_map',
    description:
      "Get the top influencers connected to an entity, scored by relationship strength and engagement. Shows who has the most impact in an entity's network.",
    input_schema: {
      type: 'object',
      properties: {
        entityType: { type: 'string', description: 'Entity type: contact, campaign, event' },
        entityId: { type: 'string', description: 'UUID of the entity' },
      },
      required: ['entityType', 'entityId'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  switch (toolName) {
    case 'get_entity_relationships': {
      const { entityType, entityId, depth } = params as {
        entityType: string;
        entityId: string;
        depth?: number;
      };
      const relationships = await getEntityRelationships(
        context.organizationId,
        entityType,
        entityId,
        { depth: depth ?? 1 }
      );
      return { relationships, count: relationships.length };
    }

    case 'find_connections': {
      const { sourceType, sourceId, targetType, targetId } = params as {
        sourceType: string;
        sourceId: string;
        targetType: string;
        targetId: string;
      };
      const path = await findConnections(
        context.organizationId,
        sourceType,
        sourceId,
        targetType,
        targetId
      );
      return {
        connected: path.length > 0,
        path,
        hops: path.length,
      };
    }

    case 'get_influence_map': {
      const { entityType, entityId } = params as {
        entityType: string;
        entityId: string;
      };
      const influencers = await getInfluenceMap(context.organizationId, entityType, entityId);
      return { influencers, count: influencers.length };
    }

    default:
      throw new Error(`Unknown graph tool: ${toolName}`);
  }
}

export const graphTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
