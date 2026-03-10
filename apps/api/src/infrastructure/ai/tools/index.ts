/**
 * AI Tool Registry
 *
 * Composes domain-specific tool modules into a single registry.
 * Each module owns its tools, schemas, and execution logic.
 */

import { logger } from '../../observability/logger.js';
import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';
import { getAgentMetaTools } from '../agent-loop.js';

import { contactTools } from './contact-tools.js';
import { donationTools } from './donation-tools.js';
import { campaignTools } from './campaign-tools.js';
import { eventTools } from './event-tools.js';
import { communicationTools } from './communication-tools.js';
import { taskTools } from './task-tools.js';

const MODULES: ToolModule[] = [
  contactTools,
  donationTools,
  campaignTools,
  eventTools,
  communicationTools,
  taskTools,
];

/** CRM domain tools only */
export const CRM_TOOLS: AITool[] = MODULES.flatMap((m) => m.tools);

/** CRM tools + agent meta-tools (ask_user, mark_complete) for agentic loop */
export const AGENT_TOOLS: AITool[] = [...CRM_TOOLS, ...getAgentMetaTools()];

/** Meta-tool names that control the agent loop, not CRM actions */
export const META_TOOL_NAMES = new Set(['ask_user', 'mark_complete']);

export type { ToolContext } from './types.js';

export async function executeToolCall(
  toolName: string,
  parameters: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const startTime = Date.now();

  const module = MODULES.find((m) => m.handles(toolName));
  if (!module) {
    throw new Error(`Unknown tool: ${toolName}`);
  }

  try {
    const result = await module.execute(toolName, parameters, context);
    const duration = Date.now() - startTime;
    logger.info(
      { toolName, duration, organizationId: context.organizationId },
      'Tool executed successfully'
    );
    return result;
  } catch (err) {
    const duration = Date.now() - startTime;
    logger.error(
      { err, toolName, duration, organizationId: context.organizationId },
      'Tool execution failed'
    );
    throw err;
  }
}
