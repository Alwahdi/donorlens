import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { pool } from '../../infrastructure/database/client.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { logAdminAction } from '../../infrastructure/audit/admin-audit.js';

const updateTemplateSchema = z.object({
  subject: z.string().min(1).max(500),
  body_html: z.string(),
  body_text: z.string(),
});

export async function emailTemplateRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  app.get(
    '/api/admin/email-templates',
    { preHandler: adminPreHandler },
    async (_request, reply) => {
      const result = await pool.query(`
      SELECT id, key, name, subject,
        COALESCE(body_html, html_content, '') as body_html,
        COALESCE(body_text, text_content, '') as body_text,
        COALESCE(variables, '[]'::jsonb) as variables,
        COALESCE(is_default, true) as is_default,
        updated_by, updated_at, created_at
      FROM email_templates ORDER BY name
    `);
      return sendSuccess(reply, result.rows);
    }
  );

  app.get(
    '/api/admin/email-templates/:key',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const result = await pool.query(
        `
      SELECT id, key, name, subject,
        COALESCE(body_html, html_content, '') as body_html,
        COALESCE(body_text, text_content, '') as body_text,
        COALESCE(variables, '[]'::jsonb) as variables,
        COALESCE(is_default, true) as is_default,
        updated_by, updated_at, created_at
      FROM email_templates WHERE key = $1`,
        [key]
      );
      if (result.rows.length === 0) {
        return reply
          .status(404)
          .send({ success: false, error: { message: 'Template not found', code: 'NOT_FOUND' } });
      }
      return sendSuccess(reply, result.rows[0]);
    }
  );

  app.put(
    '/api/admin/email-templates/:key',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const body = updateTemplateSchema.parse(request.body);
      const adminId = (request.user as any).id;

      const result = await pool.query(
        `UPDATE email_templates
       SET subject = $1, body_html = $2, html_content = $2, body_text = $3, text_content = $3, is_default = false, updated_by = $4, updated_at = NOW()
       WHERE key = $5
       RETURNING id, key, name, subject, COALESCE(body_html, html_content, '') as body_html, COALESCE(body_text, text_content, '') as body_text, COALESCE(variables, '[]'::jsonb) as variables, is_default, updated_by, updated_at, created_at`,
        [body.subject, body.body_html, body.body_text, adminId, key]
      );

      if (result.rows.length === 0) {
        return reply
          .status(404)
          .send({ success: false, error: { message: 'Template not found', code: 'NOT_FOUND' } });
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'update_email_template',
        targetType: 'system',
        targetId: key,
        details: { subject: body.subject },
        request,
      });

      return sendSuccess(reply, result.rows[0]);
    }
  );

  app.post(
    '/api/admin/email-templates/:key/reset',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { key } = request.params as { key: string };
      const adminId = (request.user as any).id;

      const result = await pool.query(
        `UPDATE email_templates SET is_default = true, updated_by = $1, updated_at = NOW() WHERE key = $2 RETURNING key`,
        [adminId, key]
      );

      if (result.rows.length === 0) {
        return reply
          .status(404)
          .send({ success: false, error: { message: 'Template not found', code: 'NOT_FOUND' } });
      }

      await logAdminAction({
        adminUserId: adminId,
        action: 'reset_email_template',
        targetType: 'system',
        targetId: key,
        details: {},
        request,
      });

      return sendSuccess(reply, { message: 'Template reset to default' });
    }
  );
}
