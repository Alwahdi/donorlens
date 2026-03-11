import { randomUUID } from 'crypto';
import { createHmac } from 'crypto';
import { db } from '../../infrastructure/database/index.js';
import { logger } from '../../infrastructure/observability/index.js';

export interface NotificationChannel {
  id: string;
  organizationId: string;
  type: 'slack' | 'teams' | 'webhook';
  name: string;
  config: SlackConfig | TeamsConfig | WebhookConfig;
  categories: string[];
  enabled: boolean;
}

interface SlackConfig {
  webhookUrl: string;
  channel?: string;
}

interface TeamsConfig {
  webhookUrl: string;
}

interface WebhookConfig {
  url: string;
  secret?: string;
  headers?: Record<string, string>;
}

// ─── Formatters ───────────────────────────────────────────────────────────────

function formatSlackPayload(notification: {
  title: string;
  message: string;
  category: string;
  actionUrl?: string;
}) {
  const blocks: any[] = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*${notification.title}*\n${notification.message}`,
      },
    },
    {
      type: 'context',
      elements: [{ type: 'mrkdwn', text: `Category: \`${notification.category}\`` }],
    },
  ];

  if (notification.actionUrl) {
    blocks.push({
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: { type: 'plain_text', text: 'View Details' },
          url: notification.actionUrl,
        },
      ],
    });
  }

  return { blocks, text: notification.title };
}

function formatTeamsPayload(notification: {
  title: string;
  message: string;
  category: string;
  actionUrl?: string;
}) {
  const card: any = {
    '@type': 'MessageCard',
    '@context': 'http://schema.org/extensions',
    summary: notification.title,
    themeColor: '10b981',
    title: notification.title,
    sections: [
      {
        text: notification.message,
        facts: [{ name: 'Category', value: notification.category }],
      },
    ],
  };

  if (notification.actionUrl) {
    card.potentialAction = [
      {
        '@type': 'OpenUri',
        name: 'View Details',
        targets: [{ os: 'default', uri: notification.actionUrl }],
      },
    ];
  }

  return card;
}

// ─── Delivery ─────────────────────────────────────────────────────────────────

async function deliverToChannel(
  channel: NotificationChannel,
  notification: { id: string; title: string; message: string; category: string; actionUrl?: string }
) {
  let url: string;
  let body: string;
  let headers: Record<string, string> = { 'Content-Type': 'application/json' };

  switch (channel.type) {
    case 'slack': {
      const config = channel.config as SlackConfig;
      url = config.webhookUrl;
      body = JSON.stringify(formatSlackPayload(notification));
      break;
    }
    case 'teams': {
      const config = channel.config as TeamsConfig;
      url = config.webhookUrl;
      body = JSON.stringify(formatTeamsPayload(notification));
      break;
    }
    case 'webhook': {
      const config = channel.config as WebhookConfig;
      url = config.url;
      body = JSON.stringify({
        event: 'notification',
        data: notification,
        timestamp: new Date().toISOString(),
      });
      if (config.secret) {
        const signature = createHmac('sha256', config.secret).update(body).digest('hex');
        headers['x-signature-256'] = `sha256=${signature}`;
      }
      if (config.headers) {
        Object.assign(headers, config.headers);
      }
      break;
    }
  }

  const deliveryId = randomUUID();
  let status: 'sent' | 'failed' = 'sent';
  let responseCode: number | null = null;
  let errorMessage: string | null = null;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10_000),
    });
    responseCode = response.status;
    if (!response.ok) {
      status = 'failed';
      errorMessage = `HTTP ${response.status}: ${await response.text().catch(() => '')}`;
    }
  } catch (error: any) {
    status = 'failed';
    errorMessage = error.message || 'Delivery failed';
  }

  // Log delivery
  await (db as any)
    .insertInto('notification_channel_deliveries')
    .values({
      id: deliveryId,
      channel_id: channel.id,
      notification_id: notification.id,
      status,
      response_code: responseCode,
      error_message: errorMessage,
      created_at: new Date(),
    })
    .execute()
    .catch((err: any) => logger.error({ err }, 'Failed to log channel delivery'));

  if (status === 'failed') {
    logger.warn(
      { channelId: channel.id, type: channel.type, error: errorMessage },
      'Notification channel delivery failed'
    );
  }
}

// ─── Fan-out ──────────────────────────────────────────────────────────────────

export async function fanOutToChannels(notification: {
  id: string;
  organizationId: string;
  title: string;
  message: string;
  category: string;
  actionUrl?: string | null;
}) {
  try {
    const channels = await (db as any)
      .selectFrom('notification_channels')
      .selectAll()
      .where('organization_id', '=', notification.organizationId)
      .where('enabled', '=', true)
      .execute();

    if (!channels?.length) return;

    const matching = (channels as any[]).filter((ch) => {
      const cats = ch.categories ?? [];
      return cats.length === 0 || cats.includes(notification.category);
    });

    await Promise.allSettled(
      matching.map((ch) =>
        deliverToChannel(
          {
            id: ch.id,
            organizationId: ch.organizationId ?? ch.organization_id,
            type: ch.type,
            name: ch.name,
            config: typeof ch.config === 'string' ? JSON.parse(ch.config) : ch.config,
            categories:
              typeof ch.categories === 'string' ? JSON.parse(ch.categories) : (ch.categories ?? []),
            enabled: ch.enabled,
          },
          {
            id: notification.id,
            title: notification.title,
            message: notification.message,
            category: notification.category,
            actionUrl: notification.actionUrl ?? undefined,
          }
        )
      )
    );
  } catch (error) {
    logger.error({ error }, 'Failed to fan out notification to channels');
  }
}

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export const channelRepository = {
  async list(organizationId: string) {
    return (db as any)
      .selectFrom('notification_channels')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .orderBy('created_at', 'desc')
      .execute();
  },

  async create(data: {
    organizationId: string;
    type: string;
    name: string;
    config: Record<string, any>;
    categories: string[];
  }) {
    return (db as any)
      .insertInto('notification_channels')
      .values({
        id: randomUUID(),
        organization_id: data.organizationId,
        type: data.type,
        name: data.name,
        config: JSON.stringify(data.config),
        categories: JSON.stringify(data.categories),
        enabled: true,
        created_at: new Date(),
        updated_at: new Date(),
      })
      .returningAll()
      .executeTakeFirst();
  },

  async update(id: string, organizationId: string, updates: Record<string, any>) {
    const set: Record<string, any> = { updated_at: new Date() };
    if (updates.name !== undefined) set.name = updates.name;
    if (updates.config !== undefined) set.config = JSON.stringify(updates.config);
    if (updates.categories !== undefined) set.categories = JSON.stringify(updates.categories);
    if (updates.enabled !== undefined) set.enabled = updates.enabled;

    return (db as any)
      .updateTable('notification_channels')
      .set(set)
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .returningAll()
      .executeTakeFirst();
  },

  async deleteOne(id: string, organizationId: string) {
    return (db as any)
      .deleteFrom('notification_channels')
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
  },
};
