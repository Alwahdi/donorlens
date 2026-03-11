import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool } from '../../infrastructure/database/client.js';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { sendCreated, sendSuccess, sendPaginated } from '../../infrastructure/http/response.js';

const submitSchema = z.object({
  email: z.string().email().max(320),
});

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
});

export async function earlyAccessRoutes(app: FastifyInstance) {
  // Public — submit email (no auth)
  app.post('/api/early-access', async (request, reply) => {
    const { email } = submitSchema.parse(request.body);

    await pool.query(
      `INSERT INTO early_access_requests (email) VALUES ($1) ON CONFLICT (email) DO NOTHING`,
      [email.toLowerCase().trim()]
    );

    return sendCreated(reply, { message: 'Request received' });
  });

  // Admin — list requests
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get('/api/admin/early-access', { preHandler: adminPreHandler }, async (request, reply) => {
    const { page, limit, search } = listSchema.parse(request.query);
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    let idx = 1;

    if (search) {
      whereClause += ` AND email ILIKE $${idx}`;
      params.push(`%${search}%`);
      idx++;
    }

    const [countRes, dataRes] = await Promise.all([
      pool.query(`SELECT COUNT(*) as total FROM early_access_requests ${whereClause}`, params),
      pool.query(
        `SELECT id, email, created_at AS "createdAt"
         FROM early_access_requests
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, limit, offset]
      ),
    ]);

    const total = Number((countRes.rows[0] as any).total);
    return sendPaginated(reply, dataRes.rows, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  });

  // Admin — delete request
  app.delete(
    '/api/admin/early-access/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await pool.query('DELETE FROM early_access_requests WHERE id = $1', [id]);
      return sendSuccess(reply, { message: 'Request deleted' });
    }
  );
}
