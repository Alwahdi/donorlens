#!/usr/bin/env tsx
/**
 * Backend Feature Generator
 *
 * Generates a complete enterprise-grade backend API module with:
 * - Routes with enterprise middleware (auth, RBAC, audit, idempotency)
 * - Service layer with caching and event publishing
 * - Repository with Kysely ORM and full-text search
 * - Validation with Zod schemas
 * - TypeScript types and DTOs
 * - Database migration with RLS policies
 * - Event handlers for domain events
 * - Test stubs
 * - Comprehensive README
 *
 * Usage:
 *   pnpm gen backend-feature analytics
 *   pnpm gen backend-feature reports --no-tests
 */

import fs from 'fs/promises';
import path from 'path';

interface GenerateOptions {
  featureName: string;
  withTests: boolean;
}

// =============================================================================
// Template: index.ts
// =============================================================================

function generateIndexTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `/**
 * ${EntityName} Module
 *
 * Public API exports for the ${featureName} module.
 */

export { ${entityName}Routes } from './routes.js';
export { ${EntityName}Service, ${entityName}Service } from './service.js';
export { ${EntityName}Repository, ${entityName}Repository } from './repositories/${entityName}.repository.js';
export * from './validation.js';
export * from './types.js';
`;
}

// =============================================================================
// Template: routes.ts
// =============================================================================

function generateRoutesTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { ${entityName}Service } from './service.js';
import { create${EntityName}Schema, update${EntityName}Schema } from './validation.js';

/**
 * ${EntityName} Routes
 *
 * CRUD operations for ${featureName}.
 *
 * Enterprise features:
 * - RBAC with granular permissions
 * - Multi-tenant isolation
 * - Audit logging on all writes
 * - Idempotency for create operations
 * - Rate limiting (global + org-level)
 */
export async function ${entityName}Routes(app: FastifyInstance) {
  const basePath = '/api/${featureName}';

  // ===========================================================================
  // List ${EntityName}s (with pagination and filters)
  // ===========================================================================
  app.get(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page = 1, limit = 20, search } = request.query as any;

      const result = await ${entityName}Service.list${EntityName}s(organizationId, {
        page: Number(page),
        limit: Number(limit),
        search,
      });

      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ===========================================================================
  // Get Single ${EntityName}
  // ===========================================================================
  app.get(
    \`\${basePath}/:id\`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const ${entityName} = await ${entityName}Service.get${EntityName}(organizationId, id);
      return sendSuccess(reply, ${entityName});
    }
  );

  // ===========================================================================
  // Create ${EntityName}
  // ===========================================================================
  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_CREATE),
        requireIdempotencyKey(),
        auditLog('${entityName}', 'create'),
      ],
      schema: {
        body: create${EntityName}Schema,
      },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = create${EntityName}Schema.parse(request.body);

      const ${entityName} = await ${entityName}Service.create${EntityName}(organizationId, data, userId);
      return sendCreated(reply, ${entityName}, \`\${basePath}/\${${entityName}.id}\`);
    }
  );

  // ===========================================================================
  // Update ${EntityName}
  // ===========================================================================
  app.put(
    \`\${basePath}/:id\`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_UPDATE),
        auditLog('${entityName}', 'update'),
      ],
      schema: {
        body: update${EntityName}Schema,
      },
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = update${EntityName}Schema.parse(request.body);

      const ${entityName} = await ${entityName}Service.update${EntityName}(organizationId, id, data, userId);
      return sendSuccess(reply, ${entityName});
    }
  );

  // ===========================================================================
  // Delete ${EntityName} (soft delete)
  // ===========================================================================
  app.delete(
    \`\${basePath}/:id\`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_DELETE),
        auditLog('${entityName}', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      await ${entityName}Service.delete${EntityName}(organizationId, id, userId);
      return reply.code(204).send();
    }
  );
}
`;
}

// =============================================================================
// Template: service.ts
// =============================================================================

function generateServiceTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `import { ${EntityName}Repository, ${entityName}Repository } from './repositories/${entityName}.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, ConflictError } from '../../infrastructure/errors/index.js';
import type { Create${EntityName}Dto, Update${EntityName}Dto, ${EntityName}FiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

/**
 * ${EntityName} Service
 *
 * Business logic for ${featureName} management.
 *
 * Enterprise features:
 * - Multi-layer caching (L1 + L2)
 * - Domain event publishing
 * - Tenant isolation validation
 * - Soft deletes
 */
export class ${EntityName}Service {
  constructor(
    private readonly repository: ${EntityName}Repository = ${entityName}Repository
  ) {}

  /**
   * List ${featureName} with pagination and filters
   */
  async list${EntityName}s(
    organizationId: string,
    filters: ${EntityName}FiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = \`${featureName}:list:\${organizationId}:\${JSON.stringify(filters)}\`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      300 // 5 minutes
    );
  }

  /**
   * Get single ${entityName} by ID
   */
  async get${EntityName}(organizationId: string, ${entityName}Id: string): Promise<any> {
    const ${entityName} = await this.repository.findById(${entityName}Id);

    if (!${entityName} || ${entityName}.organization_id !== organizationId) {
      throw new NotFoundError('${EntityName} not found', '${entityName.toUpperCase()}_NOT_FOUND');
    }

    return ${entityName};
  }

  /**
   * Create new ${entityName}
   */
  async create${EntityName}(
    organizationId: string,
    data: Create${EntityName}Dto,
    userId: string
  ): Promise<any> {
    // TODO: Add business validation here
    // Example: Check for duplicates, validate relationships, etc.

    const ${entityName} = await this.repository.create(
      {
        ...data,
        organization_id: organizationId,
      } as any,
      userId
    );

    // Publish domain event
    await eventBus.publish('${entityName}.created', {
      ${entityName}Id: ${entityName}.id,
      organizationId,
      userId,
      data: ${entityName},
    });

    await this.invalidateListCache(organizationId);
    return ${entityName};
  }

  /**
   * Update ${entityName}
   */
  async update${EntityName}(
    organizationId: string,
    ${entityName}Id: string,
    data: Update${EntityName}Dto,
    userId: string
  ): Promise<any> {
    const existing = await this.get${EntityName}(organizationId, ${entityName}Id);

    const updated = await this.repository.update(${entityName}Id, data as any, userId);

    if (!updated) {
      throw new NotFoundError('${EntityName} not found', '${entityName.toUpperCase()}_NOT_FOUND');
    }

    // Publish domain event
    await eventBus.publish('${entityName}.updated', {
      ${entityName}Id: updated.id,
      organizationId,
      userId,
      before: existing,
      after: updated,
      changes: data,
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  /**
   * Delete ${entityName} (soft delete)
   */
  async delete${EntityName}(
    organizationId: string,
    ${entityName}Id: string,
    userId: string
  ): Promise<void> {
    const existing = await this.get${EntityName}(organizationId, ${entityName}Id);

    const deleted = await this.repository.softDelete(${entityName}Id, userId);
    if (!deleted) {
      throw new NotFoundError('${EntityName} not found', '${entityName.toUpperCase()}_NOT_FOUND');
    }

    // Publish domain event
    await eventBus.publish('${entityName}.deleted', {
      ${entityName}Id,
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  // ===========================================================================
  // Private Helpers
  // ===========================================================================

  private async invalidateListCache(organizationId: string): Promise<void> {
    const pattern = \`${featureName}:list:\${organizationId}:*\`;
    await cache.deletePattern?.(pattern);
  }
}

// =============================================================================
// Singleton Export
// =============================================================================

export const ${entityName}Service = new ${EntityName}Service();
`;
}

// =============================================================================
// Template: validation.ts
// =============================================================================

function generateValidationTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `import { z } from 'zod';

// =============================================================================
// Request Schemas
// =============================================================================

export const create${EntityName}Schema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  // TODO: Add your fields here
});

export const update${EntityName}Schema = create${EntityName}Schema.partial();

export const ${entityName}FiltersSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
});

// =============================================================================
// Type Inference
// =============================================================================

export type Create${EntityName}Dto = z.infer<typeof create${EntityName}Schema>;
export type Update${EntityName}Dto = z.infer<typeof update${EntityName}Schema>;
export type ${EntityName}FiltersDto = z.infer<typeof ${entityName}FiltersSchema>;
`;
}

// =============================================================================
// Template: types.ts
// =============================================================================

function generateTypesTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `/**
 * ${EntityName} Types
 *
 * TypeScript interfaces and types for the ${featureName} module.
 */

// TODO: Import from @dl/shared/types when available
export interface ${EntityName} {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
}

export interface ${EntityName}Filters {
  search?: string;
  createdAfter?: Date;
  createdBefore?: Date;
}
`;
}

// =============================================================================
// Template: repository.ts
// =============================================================================

function generateRepositoryTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `import { BaseRepository } from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';

/**
 * ${EntityName} Repository
 *
 * Data access layer for ${featureName}.
 */
export class ${EntityName}Repository extends BaseRepository<'${featureName}', any> {
  constructor() {
    super('${featureName}');
  }

  /**
   * Search ${featureName} by name (full-text search)
   */
  async search(organizationId: string, searchQuery: string): Promise<any[]> {
    return this.database
      .selectFrom('${featureName}')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where(
        sql\`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))\`,
        '@@',
        sql\`plainto_tsquery('english', \${searchQuery})\`
      )
      .selectAll()
      .execute();
  }

  /**
   * Find ${entityName} by name
   */
  async findByName(organizationId: string, name: string): Promise<any | null> {
    const result = await this.query()
      .where('organization_id', '=', organizationId)
      .where('name', '=', name)
      .selectAll()
      .executeTakeFirst();

    return result || null;
  }
}

// Export singleton instance
export const ${entityName}Repository = new ${EntityName}Repository();
`;
}

// =============================================================================
// Template: Migration
// =============================================================================

function generateMigrationTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `-- Migration: Create ${featureName} table
-- Description: ${EntityName} management with full audit trail

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- ${featureName.toUpperCase()} TABLE
-- =============================================================================

CREATE TABLE ${featureName} (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Core fields
  name VARCHAR(255) NOT NULL,
  description TEXT,

  -- TODO: Add your custom fields here
  -- Example:
  -- status VARCHAR(50) NOT NULL DEFAULT 'active',
  -- metadata JSONB DEFAULT '{}',

  -- Audit fields
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP,
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id),

  -- Constraints
  CONSTRAINT ${featureName}_org_name_unique UNIQUE (organization_id, name) WHERE deleted_at IS NULL
);

-- =============================================================================
-- INDEXES
-- =============================================================================

-- Multi-tenant isolation (critical for performance)
CREATE INDEX idx_${featureName}_organization_id ON ${featureName}(organization_id) WHERE deleted_at IS NULL;

-- Soft delete support
CREATE INDEX idx_${featureName}_deleted_at ON ${featureName}(deleted_at);

-- Common query patterns
CREATE INDEX idx_${featureName}_created_at ON ${featureName}(created_at DESC);
CREATE INDEX idx_${featureName}_name ON ${featureName}(name) WHERE deleted_at IS NULL;

-- Full-text search (English)
CREATE INDEX idx_${featureName}_search ON ${featureName}
  USING gin(to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, '')));

-- TODO: Add custom indexes for your query patterns

-- =============================================================================
-- TRIGGERS
-- =============================================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_${featureName}_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ${featureName}_updated_at_trigger
  BEFORE UPDATE ON ${featureName}
  FOR EACH ROW
  EXECUTE FUNCTION update_${featureName}_updated_at();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================

-- Enable RLS
ALTER TABLE ${featureName} ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only access their organization's data
CREATE POLICY ${featureName}_tenant_isolation ON ${featureName}
  FOR ALL
  USING (organization_id = current_setting('app.current_organization_id', TRUE)::UUID);

-- Policy: Service role can access all data
CREATE POLICY ${featureName}_service_role ON ${featureName}
  FOR ALL
  TO service_role
  USING (true);

-- =============================================================================
-- GRANTS
-- =============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON ${featureName} TO authenticated;
GRANT ALL ON ${featureName} TO service_role;

-- =============================================================================
-- SEED DATA (Optional)
-- =============================================================================

-- TODO: Add seed data if needed
-- INSERT INTO ${featureName} (organization_id, name, description) VALUES
--   ('...', 'Sample ${EntityName}', 'Example description');
`;
}

// =============================================================================
// Template: Test stub
// =============================================================================

function generateTestTemplate(featureName: string, entityName: string, EntityName: string): string {
  return `import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ${entityName}Service } from '../service.js';

describe('${EntityName}Service', () => {
  beforeEach(async () => {
    // TODO: Setup test database
  });

  afterEach(async () => {
    // TODO: Cleanup
  });

  describe('create${EntityName}', () => {
    it('should create a new ${entityName}', async () => {
      // TODO: Implement test
      expect(true).toBe(true);
    });
  });

  describe('get${EntityName}', () => {
    it('should get ${entityName} by id', async () => {
      // TODO: Implement test
      expect(true).toBe(true);
    });

    it('should throw NotFoundError if ${entityName} does not exist', async () => {
      // TODO: Implement test
      expect(true).toBe(true);
    });
  });

  describe('update${EntityName}', () => {
    it('should update ${entityName}', async () => {
      // TODO: Implement test
      expect(true).toBe(true);
    });
  });

  describe('delete${EntityName}', () => {
    it('should soft delete ${entityName}', async () => {
      // TODO: Implement test
      expect(true).toBe(true);
    });
  });
});
`;
}

// =============================================================================
// Template: README
// =============================================================================

function generateReadmeTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `# ${EntityName} Module

Enterprise-grade ${featureName} management with full CRUD operations, audit logging, and event-driven architecture.

## Architecture

\`\`\`
┌─────────────────────────────────────────────────────┐
│                   API Routes                         │
│  • GET    /api/${featureName}                       │
│  • GET    /api/${featureName}/:id                   │
│  • POST   /api/${featureName}                       │
│  • PUT    /api/${featureName}/:id                   │
│  • DELETE /api/${featureName}/:id                   │
└─────────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────────┐
│              Middleware Chain                        │
│  1. requireAuth - JWT verification                   │
│  2. requireTenantContext - Multi-tenant isolation    │
│  3. requirePermission - RBAC authorization           │
│  4. requireIdempotencyKey - Duplicate prevention     │
│  5. auditLog - Compliance tracking                   │
└─────────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────────┐
│              Service Layer                           │
│  • Business logic                                    │
│  • Validation                                        │
│  • Event publishing                                  │
│  • Cache invalidation                                │
└─────────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────────┐
│            Repository Layer                          │
│  • Database operations (Kysely)                      │
│  • Query optimization                                │
│  • Soft deletes                                      │
│  • Full-text search                                  │
└─────────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────────┐
│              PostgreSQL                              │
│  • Table: ${featureName}                            │
│  • RLS policies                                      │
│  • Indexes                                           │
│  • Triggers                                          │
└─────────────────────────────────────────────────────┘
\`\`\`

## Enterprise Features

### 🔐 Security
- **Multi-tenant isolation**: Row-level security (RLS) ensures data segregation
- **RBAC**: Granular permissions (read, create, update, delete)
- **Audit logging**: All write operations tracked for compliance
- **Idempotency**: Prevents duplicate create operations

### ⚡ Performance
- **Multi-layer caching**: L1 (in-memory) + L2 (Redis)
- **Optimized queries**: Proper indexes for common patterns
- **Pagination**: Efficient offset-based pagination
- **Full-text search**: PostgreSQL tsvector for fast text search

### 🔄 Event-Driven
- **Domain events**: Published on create/update/delete
- **Async processing**: Background jobs for heavy operations
- **Webhooks**: Integration with external systems
- **Event sourcing ready**: All state changes tracked

### 🛡️ Reliability
- **Soft deletes**: Data never permanently deleted
- **Audit trail**: Who, what, when for all changes
- **Rate limiting**: Org-level and global limits
- **Error handling**: Comprehensive domain errors

## API Examples

### List ${EntityName}s
\`\`\`bash
curl -X GET http://localhost:4000/api/${featureName}?page=1&limit=20&search=term \\
  -H "Authorization: Bearer \${TOKEN}"
\`\`\`

### Create ${EntityName}
\`\`\`bash
curl -X POST http://localhost:4000/api/${featureName} \\
  -H "Authorization: Bearer \${TOKEN}" \\
  -H "Idempotency-Key: \${UUID}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Example ${EntityName}",
    "description": "Description here"
  }'
\`\`\`

### Update ${EntityName}
\`\`\`bash
curl -X PUT http://localhost:4000/api/${featureName}/\${ID} \\
  -H "Authorization: Bearer \${TOKEN}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Updated Name"
  }'
\`\`\`

### Delete ${EntityName}
\`\`\`bash
curl -X DELETE http://localhost:4000/api/${featureName}/\${ID} \\
  -H "Authorization: Bearer \${TOKEN}"
\`\`\`

## Domain Events

This module publishes the following domain events:

- **\`${entityName}.created\`**: When a new ${entityName} is created
- **\`${entityName}.updated\`**: When a ${entityName} is updated
- **\`${entityName}.deleted\`**: When a ${entityName} is soft deleted

### Event Payload Example
\`\`\`typescript
{
  ${entityName}Id: "uuid",
  organizationId: "uuid",
  userId: "uuid",
  data: { /* ${entityName} object */ },
  changes: { /* for updates only */ }
}
\`\`\`

### Event Handlers
Located in: \`src/infrastructure/events/handlers/${entityName}-handlers.ts\`

Add side effects like:
- Generate embeddings for semantic search
- Send notifications
- Trigger webhooks
- Update analytics

## Database Schema

\`\`\`sql
CREATE TABLE ${featureName} (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP,
  created_by UUID,
  updated_by UUID
);
\`\`\`

**Indexes:**
- \`organization_id\` - Multi-tenant isolation
- \`created_at\` - Sorting
- \`name\` - Lookups
- Full-text search index

## Permissions

Required permissions in \`src/infrastructure/auth/permissions.ts\`:

\`\`\`typescript
${entityName.toUpperCase()}_READ = '${entityName}:read'
${entityName.toUpperCase()}_CREATE = '${entityName}:create'
${entityName.toUpperCase()}_UPDATE = '${entityName}:update'
${entityName.toUpperCase()}_DELETE = '${entityName}:delete'
\`\`\`

## Testing

Run tests:
\`\`\`bash
pnpm test src/modules/${featureName}
\`\`\`

## Monitoring

Key metrics to track:
- Request latency by endpoint
- Cache hit/miss ratio
- Event processing time
- Database query performance
- Rate limit violations

## Roadmap

- [ ] Add bulk operations
- [ ] Add export functionality
- [ ] Add real-time subscriptions
- [ ] Add advanced filtering
- [ ] Add GraphQL support
- [ ] Add vector embeddings for semantic search
`;
}

// =============================================================================
// Template: Event Handlers
// =============================================================================

function generateEventHandlersTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return `/**
 * ${EntityName} Event Handlers
 *
 * Subscribe to domain events and trigger side effects.
 *
 * Examples:
 * - Generate embeddings when ${entityName} is created/updated
 * - Send notifications
 * - Update analytics
 * - Trigger webhooks
 */

import { eventBus } from '../../infrastructure/events/bus.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { logger } from '../../infrastructure/observability/logger.js';

// =============================================================================
// Event: ${entityName}.created
// =============================================================================

eventBus.subscribe('${entityName}.created', async (event) => {
  const { ${entityName}Id, organizationId, data } = event;

  logger.info({ ${entityName}Id, organizationId }, '${EntityName} created');

  // TODO: Add side effects here
  // Example: Generate embeddings for semantic search
  // await queues.ai.add('generate-embedding', {
  //   entityType: '${entityName}',
  //   entityId: ${entityName}Id,
  //   organizationId,
  //   text: data.name + ' ' + (data.description || ''),
  // });

  // Example: Send webhook
  // await queues.webhooks.add('send-webhook', {
  //   organizationId,
  //   event: '${entityName}.created',
  //   payload: data,
  // });
});

// =============================================================================
// Event: ${entityName}.updated
// =============================================================================

eventBus.subscribe('${entityName}.updated', async (event) => {
  const { ${entityName}Id, organizationId, changes } = event;

  logger.info({ ${entityName}Id, organizationId, changes }, '${EntityName} updated');

  // TODO: Add side effects here
  // Example: Re-generate embeddings if content changed
  // if (changes.name || changes.description) {
  //   await queues.ai.add('generate-embedding', {
  //     entityType: '${entityName}',
  //     entityId: ${entityName}Id,
  //     organizationId,
  //   });
  // }
});

// =============================================================================
// Event: ${entityName}.deleted
// =============================================================================

eventBus.subscribe('${entityName}.deleted', async (event) => {
  const { ${entityName}Id, organizationId } = event;

  logger.info({ ${entityName}Id, organizationId }, '${EntityName} deleted');

  // TODO: Add cleanup logic here
  // Example: Delete related embeddings
  // await pool.query(
  //   'DELETE FROM ${entityName}_embeddings WHERE ${entityName}_id = $1',
  //   [${entityName}Id]
  // );
});
`;
}

// =============================================================================
// File Writers
// =============================================================================

async function writeFile(filePath: string, content: string): Promise<void> {
  await fs.writeFile(filePath, content, 'utf-8');
  console.log(`  ✅ Created: ${path.relative(process.cwd(), filePath)}`);
}

async function generateFeature(options: GenerateOptions): Promise<void> {
  const { featureName, withTests } = options;

  // Convert feature name to different cases
  const entityName = featureName.replace(/s$/, ''); // Remove trailing 's' for singular
  const EntityName = entityName.charAt(0).toUpperCase() + entityName.slice(1);

  const apiPath = path.join(process.cwd(), 'apps', 'api', 'src');
  const modulePath = path.join(apiPath, 'modules', featureName);
  const migrationsPath = path.join(apiPath, 'infrastructure', 'database', 'migrations');
  const eventsPath = path.join(apiPath, 'infrastructure', 'events', 'handlers');

  console.log(`\n🚀 Generating enterprise-ready feature: ${featureName}`);
  console.log(`📁 Module path: ${modulePath}\n`);

  // Create directory structure
  await fs.mkdir(modulePath, { recursive: true });
  await fs.mkdir(path.join(modulePath, 'repositories'), { recursive: true });
  await fs.mkdir(migrationsPath, { recursive: true });
  await fs.mkdir(eventsPath, { recursive: true });

  if (withTests) {
    await fs.mkdir(path.join(modulePath, '__tests__'), { recursive: true });
  }

  // Get next migration number
  const existingMigrations = await fs.readdir(migrationsPath);
  const migrationNumbers = existingMigrations
    .filter((f) => f.match(/^\d{3}_/))
    .map((f) => parseInt(f.substring(0, 3)));
  const nextNumber = migrationNumbers.length > 0 ? Math.max(...migrationNumbers) + 1 : 1;
  const migrationFile = `${String(nextNumber).padStart(3, '0')}_create_${featureName}_table.sql`;

  console.log('📦 Generating feature files...\n');

  // Generate module files
  await writeFile(
    path.join(modulePath, 'index.ts'),
    generateIndexTemplate(featureName, entityName, EntityName)
  );

  await writeFile(
    path.join(modulePath, 'routes.ts'),
    generateRoutesTemplate(featureName, entityName, EntityName)
  );

  await writeFile(
    path.join(modulePath, 'service.ts'),
    generateServiceTemplate(featureName, entityName, EntityName)
  );

  await writeFile(
    path.join(modulePath, 'validation.ts'),
    generateValidationTemplate(featureName, entityName, EntityName)
  );

  await writeFile(
    path.join(modulePath, 'types.ts'),
    generateTypesTemplate(featureName, entityName, EntityName)
  );

  await writeFile(
    path.join(modulePath, 'repositories', `${entityName}.repository.ts`),
    generateRepositoryTemplate(featureName, entityName, EntityName)
  );

  // Generate migration
  await writeFile(
    path.join(migrationsPath, migrationFile),
    generateMigrationTemplate(featureName, entityName, EntityName)
  );

  // Generate event handlers
  await writeFile(
    path.join(eventsPath, `${entityName}-handlers.ts`),
    generateEventHandlersTemplate(featureName, entityName, EntityName)
  );

  // Generate README
  await writeFile(
    path.join(modulePath, 'README.md'),
    generateReadmeTemplate(featureName, entityName, EntityName)
  );

  if (withTests) {
    await writeFile(
      path.join(modulePath, '__tests__', `${entityName}.service.test.ts`),
      generateTestTemplate(featureName, entityName, EntityName)
    );
  }

  // Print comprehensive next steps
  console.log(`\n✅ Enterprise feature '${featureName}' generated successfully!\n`);
  console.log(`📋 MANDATORY STEPS (Required before feature works):\n`);
  console.log(`1. ✏️  Add Kysely types:`);
  console.log(`   📄 src/infrastructure/database/kysely.ts`);
  console.log(`   Add to Database interface: ${featureName}: ${EntityName}\n`);

  console.log(`2. 🔐 Add RBAC permissions:`);
  console.log(`   📄 src/infrastructure/auth/permissions.ts`);
  console.log(`   Add to Permission enum:`);
  console.log(`     ${entityName.toUpperCase()}_READ = '${entityName}:read',`);
  console.log(`     ${entityName.toUpperCase()}_CREATE = '${entityName}:create',`);
  console.log(`     ${entityName.toUpperCase()}_UPDATE = '${entityName}:update',`);
  console.log(`     ${entityName.toUpperCase()}_DELETE = '${entityName}:delete',\n`);

  console.log(`3. 🔌 Register routes:`);
  console.log(`   📄 src/server.ts`);
  console.log(`   Add: import { ${entityName}Routes } from './modules/${featureName}/routes.js';`);
  console.log(`   Add: await server.register(${entityName}Routes);\n`);

  console.log(`4. 📡 Register event handlers:`);
  console.log(`   📄 src/infrastructure/startup.ts`);
  console.log(`   Add: await import('./events/handlers/${entityName}-handlers.js');\n`);

  console.log(`5. 🗄️  Run migration:`);
  console.log(`   pnpm tsx src/scripts/reset-and-migrate.ts\n`);

  console.log(`📋 OPTIONAL ENHANCEMENTS:\n`);
  console.log(`6. 🤖 Add AI tool integration:`);
  console.log(`   📄 src/infrastructure/ai/agent-tools.ts`);
  console.log(`   Add tool definitions for AI assistant to interact with ${featureName}\n`);

  console.log(`7. 🎨 Add shared types (for frontend):`);
  console.log(`   📄 packages/shared/src/types.ts`);
  console.log(`   Export interface ${EntityName} for type safety across apps\n`);

  console.log(`8. 🔍 Add vector embeddings (for semantic search):`);
  console.log(`   Create migration: XXX_${entityName}_embeddings.sql`);
  console.log(`   Uncomment embedding code in event handlers\n`);

  console.log(`9. 🚀 Add feature flag (gradual rollout):`);
  console.log(
    `   INSERT INTO feature_flags (flag_name, enabled) VALUES ('${featureName}', true);\n`
  );

  console.log(`✅ ENTERPRISE FEATURES INCLUDED:\n`);
  console.log(`  ✓ Multi-tenant isolation with RLS`);
  console.log(`  ✓ RBAC with granular permissions`);
  console.log(`  ✓ Audit logging on all writes`);
  console.log(`  ✓ Idempotency keys for create operations`);
  console.log(`  ✓ Domain event publishing`);
  console.log(`  ✓ Multi-layer caching (L1 + L2)`);
  console.log(`  ✓ Soft deletes with audit trail`);
  console.log(`  ✓ Full-text search support`);
  console.log(`  ✓ Rate limiting (global + org-level)`);
  console.log(`  ✓ API versioning ready`);
  console.log(`  ✓ OpenAPI/Swagger compatible\n`);
}

// =============================================================================
// CLI
// =============================================================================

const args = process.argv.slice(2);
const featureName = args[0];
const withTests = !args.includes('--no-tests');

if (!featureName) {
  console.error('❌ Error: Feature name is required\n');
  console.log('Usage: pnpm tsx scripts/generate-feature.ts <feature-name> [--no-tests]\n');
  console.log('Example: pnpm tsx scripts/generate-feature.ts analytics');
  process.exit(1);
}

// Validate feature name
if (!/^[a-z][a-z0-9-]*$/.test(featureName)) {
  console.error('❌ Error: Feature name must be lowercase, alphanumeric, and kebab-case\n');
  console.log('Examples: contacts, campaigns, donor-segments');
  process.exit(1);
}

generateFeature({ featureName, withTests })
  .then(() => {
    console.log('🎉 Done!\n');
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
