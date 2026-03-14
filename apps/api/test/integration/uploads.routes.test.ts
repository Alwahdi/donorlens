/**
 * Uploads Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/uploads/service.js', () => ({
  uploadService: {
    upload: vi.fn(),
    getById: vi.fn(),
    remove: vi.fn(),
    getOrgUsage: vi.fn(),
  },
}));

vi.mock('../../src/modules/uploads/repository.js', () => ({
  uploadRepository: {
    create: vi.fn(),
    getById: vi.fn(),
    softDelete: vi.fn(),
    getOrgUsage: vi.fn(),
  },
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
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

vi.mock('../../src/infrastructure/storage/index.js', () => ({
  storage: {
    put: vi.fn(),
    delete: vi.fn(),
    getPublicUrl: vi.fn((key: string) => `/api/uploads/files/${key}`),
  },
}));

import { uploadService } from '../../src/modules/uploads/service.js';
import { uploadRoutes } from '../../src/modules/uploads/routes.js';

const mockService = uploadService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const UPLOAD_ID = 'upload-uuid-123';

const mockUpload = {
  id: UPLOAD_ID,
  organizationId: ORG_ID,
  originalFilename: 'test-image.png',
  url: '/api/uploads/files/test-org-id/2026/03/abc.png',
  thumbnailUrl: '/api/uploads/files/test-org-id/2026/03/abc-thumb.png',
  mimeType: 'image/png',
  fileSize: 12345,
  width: 800,
  height: 600,
  purpose: 'campaign_cover',
  entityId: null,
  createdAt: '2026-03-14T00:00:00.000Z',
};

async function buildLocalTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: ['/api/uploads/files/*'],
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

  await app.register(uploadRoutes);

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

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });

// ---------------------------------------------------------------------------
// POST /api/uploads
// ---------------------------------------------------------------------------
describe('POST /api/uploads', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: { 'Content-Type': 'multipart/form-data; boundary=----TestBoundary' },
      payload:
        '------TestBoundary\r\n' +
        'Content-Disposition: form-data; name="file"; filename="test.png"\r\n' +
        'Content-Type: image/png\r\n\r\n' +
        'fake-image-data\r\n' +
        '------TestBoundary--\r\n',
    });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: {
        Authorization: `Bearer ${createExpiredToken()}`,
        'Content-Type': 'multipart/form-data; boundary=----TestBoundary',
      },
      payload:
        '------TestBoundary\r\n' +
        'Content-Disposition: form-data; name="file"; filename="test.png"\r\n' +
        'Content-Type: image/png\r\n\r\n' +
        'fake-image-data\r\n' +
        '------TestBoundary--\r\n',
    });
    expect(res.statusCode).toBe(401);
  });

  it('201 with valid multipart upload', async () => {
    mockService.upload.mockResolvedValueOnce(mockUpload);

    const boundary = '----TestBoundary';
    const payload =
      `------TestBoundary\r\n` +
      `Content-Disposition: form-data; name="purpose"\r\n\r\n` +
      `campaign_cover\r\n` +
      `------TestBoundary\r\n` +
      `Content-Disposition: form-data; name="file"; filename="test.png"\r\n` +
      `Content-Type: image/png\r\n\r\n` +
      `\x89PNG\r\n\x1a\nfake-image-data\r\n` +
      `------TestBoundary--\r\n`;

    const res = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data.id).toBe(UPLOAD_ID);
  });

  it('400 when no file is uploaded', async () => {
    const boundary = '----TestBoundary';
    const payload =
      `------TestBoundary\r\n` +
      `Content-Disposition: form-data; name="purpose"\r\n\r\n` +
      `campaign_cover\r\n` +
      `------TestBoundary--\r\n`;

    const res = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('NO_FILE');
  });

  it('422 when service throws error', async () => {
    mockService.upload.mockRejectedValueOnce(new Error('File type image/bmp is not allowed'));

    const boundary = '----TestBoundary';
    const payload =
      `------TestBoundary\r\n` +
      `Content-Disposition: form-data; name="file"; filename="test.bmp"\r\n` +
      `Content-Type: image/bmp\r\n\r\n` +
      `fake-image-data\r\n` +
      `------TestBoundary--\r\n`;

    const res = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });

    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('UPLOAD_FAILED');
  });
});

// ---------------------------------------------------------------------------
// GET /api/uploads/:id
// ---------------------------------------------------------------------------
describe('GET /api/uploads/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/uploads/${UPLOAD_ID}` });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/uploads/${UPLOAD_ID}`,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns upload metadata', async () => {
    mockService.getById.mockResolvedValueOnce(mockUpload);

    const res = await app.inject({
      method: 'GET',
      url: `/api/uploads/${UPLOAD_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(UPLOAD_ID);
    expect(res.json().data.originalFilename).toBe('test-image.png');
    expect(res.json().data.mimeType).toBe('image/png');
  });

  it('404 for unknown upload', async () => {
    mockService.getById.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/uploads/nonexistent-id',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('404 for cross-org access (IDOR is 404, not 403)', async () => {
    mockService.getById.mockResolvedValueOnce(null);

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/uploads/${UPLOAD_ID}`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/uploads/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/uploads/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'DELETE', url: `/api/uploads/${UPLOAD_ID}` });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/uploads/${UPLOAD_ID}`,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('204 with owner token', async () => {
    mockService.remove.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/uploads/${UPLOAD_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('calls service.remove with correct args', async () => {
    mockService.remove.mockResolvedValueOnce(undefined);

    await app.inject({
      method: 'DELETE',
      url: `/api/uploads/${UPLOAD_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(mockService.remove).toHaveBeenCalledWith(ORG_ID, UPLOAD_ID);
  });
});

// ---------------------------------------------------------------------------
// GET /api/uploads/files/* (public, local file serving)
// ---------------------------------------------------------------------------
describe('GET /api/uploads/files/*', () => {
  it('does not require auth (public route)', async () => {
    // The route tries to stat a file on disk — will 404 since no real file exists,
    // but it should NOT return 401
    const res = await app.inject({
      method: 'GET',
      url: '/api/uploads/files/test-org/2026/03/image.png',
    });
    expect(res.statusCode).not.toBe(401);
  });

  it('400 for path traversal attempt', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/uploads/files/../../../etc/passwd',
    });
    expect([400, 404]).toContain(res.statusCode);
  });

  it('404 for nonexistent file', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/uploads/files/does-not-exist/image.png',
    });
    expect(res.statusCode).toBe(404);
  });
});
