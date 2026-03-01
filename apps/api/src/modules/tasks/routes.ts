import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { taskService } from './service.js';
import { createTaskSchema, updateTaskSchema, taskFiltersSchema } from './validation.js';

export async function taskRoutes(app: FastifyInstance) {
  const basePath = '/api/tasks';

  app.get(
    basePath,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.TASK_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = taskFiltersSchema.parse(request.query);

      const result = await taskService.listTasks(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    `${basePath}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.TASK_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const task = await taskService.getTask(organizationId, id);
      return sendSuccess(reply, task);
    }
  );

  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.TASK_CREATE),
        requireIdempotencyKey(),
        auditLog('task', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createTaskSchema.parse(request.body);

      const task = await taskService.createTask(organizationId, data, userId);
      reply.header('Location', `${basePath}/${task.id}`);
      return sendCreated(reply, task);
    }
  );

  app.put(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.TASK_UPDATE),
        auditLog('task', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateTaskSchema.parse(request.body);

      const task = await taskService.updateTask(organizationId, id, data, userId);
      return sendSuccess(reply, task);
    }
  );

  app.patch(
    `${basePath}/:id/complete`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.TASK_UPDATE),
        auditLog('task', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      const task = await taskService.completeTask(organizationId, id, userId);
      return sendSuccess(reply, task);
    }
  );

  app.delete(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.TASK_DELETE),
        auditLog('task', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      await taskService.deleteTask(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  app.get(
    '/api/contacts/:contactId/tasks',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.TASK_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { contactId } = request.params as { contactId: string };
      const filters = taskFiltersSchema.parse(request.query);

      const result = await taskService.listContactTasks(organizationId, contactId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );
}
