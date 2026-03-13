import { FastifyInstance } from 'fastify';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import multipart from '@fastify/multipart';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { uploadService } from './service.js';
import { uploadPurposeSchema, uploadEntityIdSchema, MAX_FILE_SIZE } from './validation.js';

export async function uploadRoutes(app: FastifyInstance) {
  await app.register(multipart, {
    limits: {
      fileSize: MAX_FILE_SIZE,
      files: 1,
    },
  });

  // ── Upload an image ────────────────────────────────────────────────────
  app.post(
    '/api/uploads',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;

      const data = await request.file();
      if (!data) {
        return reply.status(400).send({
          success: false,
          error: { message: 'No file uploaded', code: 'NO_FILE' },
        });
      }

      const buffer = await data.toBuffer();
      const purpose = uploadPurposeSchema.parse((data.fields.purpose as any)?.value || undefined);
      const entityId = uploadEntityIdSchema.parse(
        (data.fields.entityId as any)?.value || undefined
      );

      try {
        const upload = await uploadService.upload(organizationId, userId, {
          buffer,
          filename: data.filename,
          mimetype: data.mimetype,
          purpose,
          entityId,
        });
        return sendCreated(reply, upload);
      } catch (err: any) {
        return reply.status(422).send({
          success: false,
          error: { message: err.message, code: 'UPLOAD_FAILED' },
        });
      }
    }
  );

  // ── Get upload metadata ────────────────────────────────────────────────
  app.get(
    '/api/uploads/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const upload = await uploadService.getById(organizationId, id);
      if (!upload) {
        return reply.status(404).send({
          success: false,
          error: { message: 'Upload not found', code: 'NOT_FOUND' },
        });
      }
      return sendSuccess(reply, upload);
    }
  );

  // ── Delete upload ──────────────────────────────────────────────────────
  app.delete(
    '/api/uploads/:id',
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      await uploadService.remove(organizationId, id);
      return reply.status(204).send();
    }
  );

  // ── Serve local files (dev only) ───────────────────────────────────────
  if ((process.env.STORAGE_PROVIDER || 'local') === 'local') {
    const basePath = process.env.STORAGE_LOCAL_PATH || './uploads';

    app.get('/api/uploads/files/*', async (request, reply) => {
      const filePath = (request.params as any)['*'];
      if (!filePath) {
        return reply.status(400).send({ success: false, error: { message: 'Invalid path' } });
      }

      const resolvedBase = resolve(basePath);
      const fullPath = resolve(basePath, filePath);

      // Prevent path traversal — resolved path must be within the base directory
      if (!fullPath.startsWith(resolvedBase + '/')) {
        return reply.status(400).send({ success: false, error: { message: 'Invalid path' } });
      }
      try {
        const fileStat = await stat(fullPath);
        if (!fileStat.isFile()) {
          return reply.status(404).send({ success: false, error: { message: 'Not found' } });
        }

        const ext = filePath.split('.').pop()?.toLowerCase() || '';
        const mimeMap: Record<string, string> = {
          png: 'image/png',
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          webp: 'image/webp',
          gif: 'image/gif',
          svg: 'image/svg+xml',
          ico: 'image/x-icon',
        };

        reply.header('Content-Type', mimeMap[ext] || 'application/octet-stream');
        reply.header('Cache-Control', 'public, max-age=31536000, immutable');
        reply.header('Content-Length', fileStat.size);

        return reply.send(createReadStream(fullPath));
      } catch {
        return reply.status(404).send({ success: false, error: { message: 'Not found' } });
      }
    });
  }
}
