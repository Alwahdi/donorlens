/**
 * Import/Export Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

vi.mock('../../src/infrastructure/auth/permissions.js', () => ({
  Permission: {
    CONTACT_IMPORT: 'contact:import',
    CONTACT_EXPORT: 'contact:export',
  },
  requirePermission: () => async () => {},
}));

vi.mock('../../src/modules/import-export/service.js', () => ({
  importExportService: {
    uploadAndPreview: vi.fn(),
    applyMapping: vi.fn(),
    executeImport: vi.fn(),
    getImportProgress: vi.fn(),
    getHistory: vi.fn(),
    getJob: vi.fn(),
    undoImport: vi.fn(),
    getErrorReport: vi.fn(),
    analyzeImportData: vi.fn(),
    listMappingTemplates: vi.fn(),
    createMappingTemplate: vi.fn(),
    updateMappingTemplate: vi.fn(),
    deleteMappingTemplate: vi.fn(),
    getExportColumns: vi.fn(),
    exportData: vi.fn(),
  },
}));

vi.mock('../../src/modules/import-export/platform-presets.js', () => ({
  listPresets: vi.fn().mockReturnValue([
    { id: 'bloomerang', name: 'Bloomerang', entityTypes: ['contacts', 'donations'] },
    { id: 'neon', name: 'Neon CRM', entityTypes: ['contacts'] },
  ]),
}));

import { importExportService } from '../../src/modules/import-export/service.js';
import { importExportRoutes } from '../../src/modules/import-export/routes.js';

const mockService = importExportService as {
  [K in keyof typeof importExportService]: ReturnType<typeof vi.fn>;
};

const ORG_ID = 'test-org-id';
const USER_ID = 'user-1';
const JOB_ID = 'job-uuid-1';
const TEMPLATE_ID = 'template-uuid-1';

const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/register'];

async function buildLocalTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: PUBLIC_PATHS,
    })
  );

  app.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          issues: (error as any).issues,
        },
      });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply
        .status(statusCode)
        .send({ error: { message: error.message, code: 'HTTP_ERROR' } });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });

  await app.register(importExportRoutes);
  await app.ready();
  return app;
}

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildLocalTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

const ownerToken = () => createTestToken({ sub: USER_ID, organizationId: ORG_ID, role: 'owner' });

// ─── Auth: 401 for unauthenticated requests ──────────────────────────────────

describe('Auth enforcement', () => {
  const protectedRoutes = [
    { method: 'GET' as const, url: '/api/import/presets' },
    { method: 'GET' as const, url: '/api/import/history' },
    { method: 'GET' as const, url: `/api/import/${JOB_ID}` },
    { method: 'GET' as const, url: '/api/import/templates' },
    { method: 'GET' as const, url: '/api/export/columns?entityType=contacts' },
  ];

  for (const route of protectedRoutes) {
    it(`returns 401 for ${route.method} ${route.url} without auth`, async () => {
      const res = await app.inject({ method: route.method, url: route.url });
      expect(res.statusCode).toBe(401);
    });
  }

  it('returns 401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/import/presets',
      headers: { authorization: `Bearer ${createExpiredToken({ sub: USER_ID })}` },
    });
    expect(res.statusCode).toBe(401);
  });
});

// ─── GET /api/import/presets ──────────────────────────────────────────────────

describe('GET /api/import/presets', () => {
  it('returns 200 with platform presets', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/import/presets',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeInstanceOf(Array);
    expect(body.data.length).toBe(2);
    expect(body.data[0]).toHaveProperty('id');
    expect(body.data[0]).toHaveProperty('name');
  });
});

// ─── GET /api/import/history ─────────────────────────────────────────────────

describe('GET /api/import/history', () => {
  it('returns 200 with paginated history', async () => {
    mockService.getHistory.mockResolvedValue({
      data: [
        {
          id: JOB_ID,
          fileName: 'test.csv',
          status: 'completed',
          createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/import/history',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeInstanceOf(Array);
    expect(body.meta).toBeDefined();
    expect(body.meta.total).toBe(1);
    expect(mockService.getHistory).toHaveBeenCalledWith(ORG_ID, 1, 20);
  });

  it('accepts page and limit query params', async () => {
    mockService.getHistory.mockResolvedValue({ data: [], total: 0 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/import/history?page=2&limit=10',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.getHistory).toHaveBeenCalledWith(ORG_ID, 2, 10);
  });
});

// ─── GET /api/import/:jobId ──────────────────────────────────────────────────

describe('GET /api/import/:jobId', () => {
  it('returns 200 with job details', async () => {
    const mockJob = {
      id: JOB_ID,
      organizationId: ORG_ID,
      fileName: 'donors.csv',
      status: 'mapped',
      entityType: 'contacts',
      totalRows: 100,
      columnMapping: { Name: 'first_name' },
    };
    mockService.getJob.mockResolvedValue(mockJob);

    const res = await app.inject({
      method: 'GET',
      url: `/api/import/${JOB_ID}`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBe(JOB_ID);
    expect(body.data.fileName).toBe('donors.csv');
    expect(mockService.getJob).toHaveBeenCalledWith(ORG_ID, JOB_ID);
  });
});

// ─── GET /api/import/:jobId/progress ──────────────────────────────────────────

describe('GET /api/import/:jobId/progress', () => {
  it('returns 200 with progress data', async () => {
    mockService.getImportProgress.mockResolvedValue({
      status: 'processing',
      processedRows: 50,
      totalRows: 100,
      errorCount: 2,
      percentage: 50,
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/import/${JOB_ID}/progress`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.percentage).toBe(50);
    expect(mockService.getImportProgress).toHaveBeenCalledWith(ORG_ID, JOB_ID);
  });
});

// ─── GET /api/import/templates ────────────────────────────────────────────────

describe('GET /api/import/templates', () => {
  it('returns 200 with templates list', async () => {
    mockService.listMappingTemplates.mockResolvedValue([
      { id: TEMPLATE_ID, name: 'Default Contacts', entityType: 'contacts', columnMapping: {} },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/import/templates',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeInstanceOf(Array);
    expect(body.data[0].id).toBe(TEMPLATE_ID);
    expect(mockService.listMappingTemplates).toHaveBeenCalledWith(ORG_ID, undefined);
  });

  it('passes entityType filter', async () => {
    mockService.listMappingTemplates.mockResolvedValue([]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/import/templates?entityType=donations',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.listMappingTemplates).toHaveBeenCalledWith(ORG_ID, 'donations');
  });
});

// ─── GET /api/export/columns ─────────────────────────────────────────────────

describe('GET /api/export/columns', () => {
  it('returns 200 with column definitions', async () => {
    mockService.getExportColumns.mockResolvedValue([
      { key: 'first_name', label: 'First Name', type: 'string' },
      { key: 'email', label: 'Email', type: 'string' },
    ]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/export/columns?entityType=contacts',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeInstanceOf(Array);
    expect(body.data.length).toBe(2);
    expect(mockService.getExportColumns).toHaveBeenCalledWith('contacts');
  });

  it('returns 400 for invalid entityType', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/export/columns?entityType=invalid',
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.success).toBe(false);
  });
});

// ─── PUT /api/import/:jobId/mapping ──────────────────────────────────────────

describe('PUT /api/import/:jobId/mapping', () => {
  it('returns 200 with valid mapping', async () => {
    mockService.applyMapping.mockResolvedValue({
      validRows: 95,
      invalidRows: 5,
      warnings: [],
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/import/${JOB_ID}/mapping`,
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        columnMapping: { Name: 'first_name', Email: 'email' },
        duplicateStrategy: 'skip',
      },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.validRows).toBe(95);
    expect(mockService.applyMapping).toHaveBeenCalledWith(
      ORG_ID,
      JOB_ID,
      { Name: 'first_name', Email: 'email' },
      'skip',
      undefined,
      undefined
    );
  });

  it('returns 422 for missing columnMapping', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/import/${JOB_ID}/mapping`,
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        duplicateStrategy: 'skip',
      },
    });

    expect(res.statusCode).toBe(422);
  });

  it('returns 422 for invalid duplicateStrategy', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/import/${JOB_ID}/mapping`,
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        columnMapping: { Name: 'first_name' },
        duplicateStrategy: 'invalid_strategy',
      },
    });

    expect(res.statusCode).toBe(422);
  });
});

// ─── POST /api/import/:jobId/execute ──────────────────────────────────────────

describe('POST /api/import/:jobId/execute', () => {
  it('returns 200 on successful execute', async () => {
    mockService.executeImport.mockResolvedValue({
      importedCount: 90,
      skippedCount: 5,
      errorCount: 5,
    });

    const res = await app.inject({
      method: 'POST',
      url: `/api/import/${JOB_ID}/execute`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.importedCount).toBe(90);
    expect(mockService.executeImport).toHaveBeenCalledWith(ORG_ID, JOB_ID, USER_ID);
  });
});

// ─── POST /api/import/:jobId/undo ─────────────────────────────────────────────

describe('POST /api/import/:jobId/undo', () => {
  it('returns 200 on successful undo', async () => {
    mockService.undoImport.mockResolvedValue({ deletedCount: 42 });

    const res = await app.inject({
      method: 'POST',
      url: `/api/import/${JOB_ID}/undo`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.deletedCount).toBe(42);
  });
});

// ─── POST /api/import/:jobId/analyze ──────────────────────────────────────────

describe('POST /api/import/:jobId/analyze', () => {
  it('returns 200 with analysis suggestions', async () => {
    mockService.analyzeImportData.mockResolvedValue([
      { field: 'email', issue: 'invalid_format', count: 3, suggestion: 'Fix email format' },
    ]);

    const res = await app.inject({
      method: 'POST',
      url: `/api/import/${JOB_ID}/analyze`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeInstanceOf(Array);
    expect(body.data[0].field).toBe('email');
  });
});

// ─── POST /api/import/templates ───────────────────────────────────────────────

describe('POST /api/import/templates', () => {
  it('returns 201 when creating a template', async () => {
    const newTemplate = {
      id: TEMPLATE_ID,
      name: 'My Contacts Template',
      entityType: 'contacts',
      columnMapping: { Name: 'first_name' },
    };
    mockService.createMappingTemplate.mockResolvedValue(newTemplate);

    const res = await app.inject({
      method: 'POST',
      url: '/api/import/templates',
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        name: 'My Contacts Template',
        entityType: 'contacts',
        columnMapping: { Name: 'first_name' },
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.name).toBe('My Contacts Template');
  });

  it('returns 422 for missing required fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/import/templates',
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        name: 'Missing entity type',
      },
    });

    expect(res.statusCode).toBe(422);
  });
});

// ─── DELETE /api/import/templates/:templateId ────────────────────────────────

describe('DELETE /api/import/templates/:templateId', () => {
  it('returns 204 on successful delete', async () => {
    mockService.deleteMappingTemplate.mockResolvedValue(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/import/templates/${TEMPLATE_ID}`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
    expect(mockService.deleteMappingTemplate).toHaveBeenCalledWith(ORG_ID, TEMPLATE_ID);
  });
});

// ─── POST /api/export ─────────────────────────────────────────────────────────

describe('POST /api/export', () => {
  it('returns 200 with exported file', async () => {
    mockService.exportData.mockResolvedValue({
      buffer: Buffer.from('first_name,email\nJohn,john@test.com'),
      contentType: 'text/csv',
      fileName: 'contacts-export.csv',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/export',
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        entityType: 'contacts',
        format: 'csv',
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('contacts-export.csv');
  });

  it('returns 422 for missing entityType', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/export',
      headers: {
        authorization: `Bearer ${ownerToken()}`,
        'content-type': 'application/json',
      },
      payload: {
        format: 'csv',
      },
    });

    expect(res.statusCode).toBe(422);
  });
});

// ─── GET /api/import/:jobId/errors/download ──────────────────────────────────

describe('GET /api/import/:jobId/errors/download', () => {
  it('returns 200 with CSV error report', async () => {
    mockService.getErrorReport.mockResolvedValue({
      buffer: Buffer.from('row,error\n5,Invalid email'),
      fileName: 'errors-job-1.csv',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/import/${JOB_ID}/errors/download`,
      headers: { authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('errors-job-1.csv');
  });
});
