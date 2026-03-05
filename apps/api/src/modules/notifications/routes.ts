import { randomUUID } from 'crypto';
import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { db } from '../../infrastructure/database/index.js';
import { emitToOrg } from '../../infrastructure/socket.js';
import { sendSuccess } from '../../infrastructure/http/response.js';

interface Notification {
  id: string;
  organizationId: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
}

export async function notificationRoutes(app: FastifyInstance) {
  app.get(
    '/api/notifications',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;

      const notifications = await db
        .selectFrom('notifications')
        .selectAll()
        .where('organization_id', '=', organizationId)
        .orderBy('created_at', 'desc')
        .limit(50)
        .execute();

      const mapped: Notification[] = notifications.map(n => ({
        id: n.id,
        organizationId: n.organization_id,
        type: n.type,
        title: n.title,
        message: n.message,
        data: n.data,
        read: n.read,
        createdAt: n.created_at.toISOString(),
      }));

      return sendSuccess(reply, mapped);
    }
  );

  app.patch(
    '/api/notifications/:id/read',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      await db
        .updateTable('notifications')
        .set({ read: true })
        .where('id', '=', id)
        .execute();

      return sendSuccess(reply, { success: true });
    }
  );

  app.patch(
    '/api/notifications/read-all',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;

      await db
        .updateTable('notifications')
        .set({ read: true })
        .where('organization_id', '=', organizationId)
        .execute();

      return sendSuccess(reply, { success: true });
    }
  );

  app.delete(
    '/api/notifications/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      await db
        .deleteFrom('notifications')
        .where('id', '=', id)
        .execute();

      return sendSuccess(reply, { success: true });
    }
  );
}

interface CreateNotificationInput {
  organizationId: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

export async function createNotification(input: CreateNotificationInput) {
  const notification = await db
    .insertInto('notifications')
    .values({
      id: randomUUID(),
      organization_id: input.organizationId,
      type: input.type,
      title: input.title,
      message: input.message,
      data: input.data ? JSON.stringify(input.data) : null,
      read: false,
      created_at: new Date(),
    })
    .returningAll()
    .executeTakeFirst();

  if (notification) {
    emitToOrg(input.organizationId, 'notification', {
      id: notification.id,
      organizationId: notification.organization_id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      data: notification.data,
      read: false,
      createdAt: notification.created_at.toISOString(),
    });
  }

  return notification;
}
