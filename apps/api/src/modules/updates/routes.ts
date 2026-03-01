import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { db } from '../../infrastructure/database/index.js';
import { sendSuccess, sendPaginated } from '../../infrastructure/http/response.js';
import { createAppUpdateSchema, updateAppUpdateSchema } from './schema.js';

export async function appUpdatesRoutes(app: FastifyInstance) {
    // Public/User Routes
    app.get(
        '/api/updates/latest',
        {
            preHandler: [requireAuth],
        },
        async (request, reply) => {
            const latest = await db
                .selectFrom('app_updates')
                .selectAll()
                .where('status', '=', 'published')
                .where('published_at', 'is not', null)
                .orderBy('published_at', 'desc') // Use published_at for timeline accuracy
                .orderBy('created_at', 'desc')   // Fallback
                .limit(1)
                .executeTakeFirst();

            return sendSuccess(reply, latest || null);
        }
    );

    app.get(
        '/api/updates',
        {
            preHandler: [requireAuth],
        },
        async (request, reply) => {
            const { page = 1, limit = 20 } = request.query as any;
            const offset = (Number(page) - 1) * Number(limit);

            const query = db
                .selectFrom('app_updates')
                .selectAll()
                .where('status', '=', 'published')
                .where('published_at', 'is not', null)
                .orderBy('published_at', 'desc');

            const [updates, countResult] = await Promise.all([
                query.limit(Number(limit)).offset(offset).execute(),
                query
                    .select((eb) => eb.fn.countAll().as('total'))
                    .clearOrderBy()
                    .clearLimit()
                    .clearOffset()
                    .executeTakeFirst(),
            ]);

            const total = Number(countResult?.total || 0);
            const totalPages = Math.ceil(total / Number(limit));

            return sendPaginated(reply, updates, {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages,
            });
        }
    );

    // Admin Routes
    const adminPreHandler = [requireAuth, requirePlatformAdmin];

    app.get(
        '/api/admin/updates',
        {
            preHandler: adminPreHandler,
        },
        async (request, reply) => {
            const { page = 1, limit = 20 } = request.query as any;
            const offset = (Number(page) - 1) * Number(limit);

            const query = db.selectFrom('app_updates').selectAll().orderBy('created_at', 'desc');

            const [updates, countResult] = await Promise.all([
                query.limit(Number(limit)).offset(offset).execute(),
                query
                    .select((eb) => eb.fn.countAll().as('total'))
                    .clearOrderBy()
                    .clearLimit()
                    .clearOffset()
                    .executeTakeFirst(),
            ]);

            const total = Number(countResult?.total || 0);
            const totalPages = Math.ceil(total / Number(limit));

            return sendPaginated(reply, updates, {
                page: Number(page),
                limit: Number(limit),
                total,
                totalPages,
            });
        }
    );

    app.get(
        '/api/admin/updates/:id',
        {
            preHandler: adminPreHandler,
        },
        async (request, reply) => {
            const { id } = request.params as { id: string };

            const update = await db
                .selectFrom('app_updates')
                .selectAll()
                .where('id', '=', id)
                .executeTakeFirst();

            if (!update) {
                return reply.status(404).send({ error: { message: 'Update not found', code: 'NOT_FOUND' } });
            }

            return sendSuccess(reply, update);
        }
    );

    app.post(
        '/api/admin/updates',
        {
            preHandler: adminPreHandler,
        },
        async (request, reply) => {
            const body = createAppUpdateSchema.parse(request.body);
            const userId = (request.user as any).id;

            const update = await db
                .insertInto('app_updates')
                .values({
                    version: body.version,
                    title: body.title,
                    content: body.content,
                    type: body.type,
                    status: body.status,
                    created_by: userId,
                    published_at: body.status === 'published' ? new Date() : null,
                    created_at: new Date(),
                    updated_at: new Date(),
                })
                .returningAll()
                .executeTakeFirst();

            return sendSuccess(reply, update);
        }
    );

    app.put(
        '/api/admin/updates/:id',
        {
            preHandler: adminPreHandler,
        },
        async (request, reply) => {
            const { id } = request.params as { id: string };
            const body = updateAppUpdateSchema.parse(request.body);

            const existing = await db
                .selectFrom('app_updates')
                .select(['status', 'published_at'])
                .where('id', '=', id)
                .executeTakeFirst();

            if (!existing) {
                return reply.status(404).send({ error: { message: 'Update not found', code: 'NOT_FOUND' } });
            }

            // Determine published_at logic
            let publishedAt = existing.published_at;
            if (body.status === 'published' && existing.status !== 'published') {
                publishedAt = new Date(); // Newly published
            } else if (body.status === 'draft') {
                publishedAt = null; // Un-published
            }

            const update = await db
                .updateTable('app_updates')
                .set({
                    ...body,
                    published_at: publishedAt,
                    updated_at: new Date(),
                })
                .where('id', '=', id)
                .returningAll()
                .executeTakeFirst();

            return sendSuccess(reply, update);
        }
    );

    app.delete(
        '/api/admin/updates/:id',
        {
            preHandler: adminPreHandler,
        },
        async (request, reply) => {
            const { id } = request.params as { id: string };

            await db.deleteFrom('app_updates').where('id', '=', id).execute();

            return sendSuccess(reply, { deleted: true });
        }
    );
}
