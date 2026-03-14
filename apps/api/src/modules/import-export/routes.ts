import { FastifyInstance } from 'fastify';
import multipart from '@fastify/multipart';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  calculatePaginationMeta,
} from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { importExportService } from './service.js';
import { listPresets } from './platform-presets.js';
import {
  uploadSchema,
  applyMappingSchema,
  exportSchema,
  importHistoryFiltersSchema,
  createMappingTemplateSchema,
  updateMappingTemplateSchema,
  listMappingTemplatesSchema,
  fuzzyDedupConfigSchema,
  transformPreviewSchema,
} from './validation.js';

export async function importExportRoutes(app: FastifyInstance) {
  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
    },
  });

  // ─── Platform Presets ─────────────────────────────────────────────────
  app.get(
    '/api/import/presets',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (_request, reply) => {
      return sendSuccess(reply, listPresets());
    }
  );

  // ─── Upload & Preview ──────────────────────────────────────────────────
  app.post(
    '/api/import/upload',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
        auditLog('import_job', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;

      const data = await request.file();
      if (!data) {
        return reply
          .status(400)
          .send({ success: false, error: { message: 'No file uploaded', code: 'NO_FILE' } });
      }

      const buffer = await data.toBuffer();
      const entityType = (data.fields.entityType as any)?.value || undefined;
      const presetId = (data.fields.presetId as any)?.value || undefined;
      const sheetName = (data.fields.sheetName as any)?.value || undefined;
      const parsed = uploadSchema.parse({
        entityType: entityType || undefined,
        presetId,
        sheetName,
      });

      const preview = await importExportService.uploadAndPreview(
        organizationId,
        userId,
        parsed.entityType,
        data.filename,
        buffer,
        parsed.presetId,
        parsed.sheetName
      );

      return sendCreated(reply, preview);
    }
  );

  // ─── Apply Column Mapping ──────────────────────────────────────────────
  app.put(
    '/api/import/:jobId/mapping',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };
      const body = applyMappingSchema.parse(request.body);

      const result = await importExportService.applyMapping(
        organizationId,
        jobId,
        body.columnMapping,
        body.duplicateStrategy,
        body.entityType,
        body.transformRules
      );

      return sendSuccess(reply, result);
    }
  );

  // ─── Transform Preview ──────────────────────────────────────────────────
  app.post(
    '/api/import/:jobId/transform-preview',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };
      const body = transformPreviewSchema.parse(request.body);

      const result = await importExportService.transformPreview(
        organizationId,
        jobId,
        body.transformRules
      );

      return sendSuccess(reply, result);
    }
  );

  // ─── Execute Import ────────────────────────────────────────────────────
  app.post(
    '/api/import/:jobId/execute',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
        auditLog('import_job', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };

      const result = await importExportService.executeImport(organizationId, jobId, userId);
      return sendSuccess(reply, result);
    }
  );

  // ─── Import Progress (polling) ──────────────────────────────────────────
  app.get(
    '/api/import/:jobId/progress',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };

      const progress = await importExportService.getImportProgress(organizationId, jobId);
      return sendSuccess(reply, progress);
    }
  );

  // ─── Import History ────────────────────────────────────────────────────
  app.get(
    '/api/import/history',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page, limit } = importHistoryFiltersSchema.parse(request.query);

      const { data, total } = await importExportService.getHistory(organizationId, page, limit);
      const meta = calculatePaginationMeta(page, limit, total);
      return sendPaginated(reply, data, meta);
    }
  );

  // ─── Get Single Import Job ─────────────────────────────────────────────
  app.get(
    '/api/import/:jobId',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };

      const job = await importExportService.getJob(organizationId, jobId);
      return sendSuccess(reply, job);
    }
  );

  // ─── Undo Import ──────────────────────────────────────────────────────
  app.post(
    '/api/import/:jobId/undo',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
        auditLog('import_job', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };

      const result = await importExportService.undoImport(organizationId, jobId);
      return sendSuccess(reply, result);
    }
  );

  // ─── Download Error Report ──────────────────────────────────────────
  app.get(
    '/api/import/:jobId/errors/download',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };

      const { buffer, fileName } = await importExportService.getErrorReport(organizationId, jobId);
      return reply
        .header('Content-Type', 'text/csv')
        .header('Content-Disposition', `attachment; filename="${fileName}"`)
        .send(buffer);
    }
  );

  // ─── Analyze Data Quality ─────────────────────────────────────────────
  app.post(
    '/api/import/:jobId/analyze',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };

      const suggestions = await importExportService.analyzeImportData(organizationId, jobId);
      return sendSuccess(reply, suggestions);
    }
  );

  // ─── Fuzzy Duplicate Detection ─────────────────────────────────────────
  app.post(
    '/api/import/:jobId/fuzzy-duplicates',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { jobId } = request.params as { jobId: string };
      const config = fuzzyDedupConfigSchema.parse(request.body);

      const result = await importExportService.detectDuplicates(organizationId, jobId, config);
      return sendSuccess(reply, result);
    }
  );

  // ─── Mapping Templates ─────────────────────────────────────────────────
  app.get(
    '/api/import/templates',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { entityType } = listMappingTemplatesSchema.parse(request.query);

      const templates = await importExportService.listMappingTemplates(organizationId, entityType);
      return sendSuccess(reply, templates);
    }
  );

  app.post(
    '/api/import/templates',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
        auditLog('mapping_template', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const body = createMappingTemplateSchema.parse(request.body);

      const template = await importExportService.createMappingTemplate(
        organizationId,
        userId,
        body
      );
      return sendCreated(reply, template);
    }
  );

  app.put(
    '/api/import/templates/:templateId',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { templateId } = request.params as { templateId: string };
      const body = updateMappingTemplateSchema.parse(request.body);

      const template = await importExportService.updateMappingTemplate(
        organizationId,
        templateId,
        body
      );
      return sendSuccess(reply, template);
    }
  );

  app.delete(
    '/api/import/templates/:templateId',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_IMPORT),
        auditLog('mapping_template', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { templateId } = request.params as { templateId: string };

      await importExportService.deleteMappingTemplate(organizationId, templateId);
      return reply.status(204).send();
    }
  );

  // ─── Export Columns (schema only) ───────────────────────────────────────
  app.get(
    '/api/export/columns',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_EXPORT),
      ],
    },
    async (request, reply) => {
      const { entityType } = request.query as { entityType: string };
      if (!['contacts', 'donations', 'campaigns', 'events'].includes(entityType)) {
        return reply
          .status(400)
          .send({
            success: false,
            error: { message: 'Invalid entity type', code: 'INVALID_ENTITY_TYPE' },
          });
      }

      const columns = await importExportService.getExportColumns(entityType as any);
      return sendSuccess(reply, columns);
    }
  );

  // ─── Export ────────────────────────────────────────────────────────────
  app.post(
    '/api/export',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_EXPORT),
        auditLog('export', 'read'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const body = exportSchema.parse(request.body);

      const { buffer, contentType, fileName } = await importExportService.exportData(
        organizationId,
        body.entityType,
        body.format,
        body.filters,
        body.columns
      );

      return reply
        .header('Content-Type', contentType)
        .header('Content-Disposition', `attachment; filename="${fileName}"`)
        .send(buffer);
    }
  );
}
