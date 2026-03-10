import type { AITool } from '../providers/anthropic.js';

export interface ToolContext {
  organizationId: string;
  userId: string;
}

export interface ToolModule {
  tools: AITool[];
  execute(
    toolName: string,
    params: Record<string, unknown>,
    context: ToolContext
  ): Promise<unknown>;
  handles(toolName: string): boolean;
}
