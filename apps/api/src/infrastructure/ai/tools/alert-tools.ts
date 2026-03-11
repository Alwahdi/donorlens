import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';

const TOOL_NAMES = ['get_recent_alerts', 'dismiss_alert'];

const TOOLS: AITool[] = [
  {
    name: 'get_recent_alerts',
    description: 'Get recent unread proactive alerts (anomalies, opportunities, anniversaries).',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max alerts to return (default 10)' },
      },
      required: [],
    },
  },
  {
    name: 'dismiss_alert',
    description: 'Dismiss a proactive alert so it no longer appears.',
    input_schema: {
      type: 'object',
      properties: {
        alertId: { type: 'string', description: 'UUID of the alert to dismiss' },
      },
      required: ['alertId'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  const { getAlerts, dismissAlert } =
    await import('../../../modules/ai-intelligence/alert-service.js');

  switch (toolName) {
    case 'get_recent_alerts': {
      const limit = (params.limit as number) ?? 10;
      const alerts = await getAlerts(context.organizationId, { unread: true, limit });
      return { alerts, count: alerts.length };
    }

    case 'dismiss_alert': {
      const alertId = params.alertId as string;
      await dismissAlert(context.organizationId, alertId);
      return { dismissed: true, alertId };
    }

    default:
      throw new Error(`Unknown alert tool: ${toolName}`);
  }
}

export const alertTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => TOOL_NAMES.includes(name),
};
