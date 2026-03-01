# ⚡ Quick Reference - Feature Development

**Copy/paste templates for common tasks**

---

## 🚀 Generate New Feature

```bash
cd apps/api
pnpm tsx scripts/generate-feature.ts {feature-name}
```

---

## 📦 Standard Module Structure

```
src/modules/{feature}/
├── index.ts                    # Exports
├── routes.ts                   # HTTP endpoints
├── service.ts                  # Business logic
├── validation.ts               # Zod schemas
├── types.ts                    # TypeScript interfaces
└── repositories/
    └── {entity}.repository.ts  # Data access
```

---

## 🗃️ Migration Template

```sql
-- migrations/00X_create_{table}_table.sql
CREATE TABLE {table}s (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Your columns
  name VARCHAR(255) NOT NULL,

  -- Audit fields
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id)
);

CREATE INDEX idx_{table}s_org_id ON {table}s(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_{table}s_deleted_at ON {table}s(deleted_at);
```

---

## 🔷 Shared Type Template

```typescript
// packages/shared/src/types.ts
export interface {Entity} {
  id: string;
  organizationId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
}
```

---

## 🔧 Kysely Schema Update

```typescript
// apps/api/src/infrastructure/database/kysely.ts
import type { {Entity} } from '@dl/shared/types';

export interface Database {
  {table}s: {Entity};
}
```

---

## 🔐 Add Permissions

```typescript
// infrastructure/auth/permissions.ts
export enum Permission {
  {ENTITY}_CREATE = '{entity}:create',
  {ENTITY}_READ = '{entity}:read',
  {ENTITY}_UPDATE = '{entity}:update',
  {ENTITY}_DELETE = '{entity}:delete',
}

// Update ROLE_PERMISSIONS
Owner: [Permission.{ENTITY}_CREATE, Permission.{ENTITY}_READ, ...]
```

---

## 🛣️ Register Routes

```typescript
// server.ts
import { {entity}Routes } from './modules/{feature}/routes.js';

await server.register({entity}Routes);
```

---

## 🤖 Connect AI Tool

```typescript
// infrastructure/ai/agent-tools.ts
import { {entity}Service } from '../../modules/{feature}/service.js';

export const CRM_TOOLS: AITool[] = [
  {
    name: '{action}_{entity}',
    description: '...',
    input_schema: { /* ... */ }
  }
];

// In executeToolCall():
case '{action}_{entity}':
  return {entity}Service.{method}(context.organizationId, parameters);
```

---

## 📝 Common Zod Schemas

```typescript
// validation.ts
import { z } from 'zod';

// String validations
z.string().min(1).max(255)
z.string().email()
z.string().url()
z.string().uuid()
z.string().regex(/pattern/)

// Number validations
z.number().int()
z.number().positive()
z.number().min(0).max(100)

// Date validations
z.date()
z.string().datetime()

// Array validations
z.array(z.string())
z.array(z.object({ ... }))

// Object validations
z.object({
  name: z.string(),
  email: z.string().email(),
})

// Optional/nullable
z.string().optional()
z.string().nullable()
z.string().default('value')

// Transformations
z.string().email().toLowerCase()
z.string().trim()

// Refinements
z.string().refine(val => val.length > 5, {
  message: 'Must be longer than 5 chars'
})
```

---

## 🗄️ Common Repository Methods

```typescript
// repositories/{entity}.repository.ts
export class {Entity}Repository extends BaseRepository<'{table}', {Entity}> {
  constructor() {
    super('{table}');
  }

  // Full-text search
  async search(orgId: string, query: string) {
    return this.database
      .selectFrom('{table}')
      .where('organization_id', '=', orgId)
      .where('deleted_at', 'is', null)
      .where(
        sql`to_tsvector('english', name)`,
        '@@',
        sql`plainto_tsquery('english', ${query})`
      )
      .selectAll()
      .execute();
  }

  // Find by field
  async findByName(orgId: string, name: string) {
    return this.query()
      .where('organization_id', '=', orgId)
      .where('name', '=', name)
      .selectAll()
      .executeTakeFirst();
  }

  // Join query
  async getWithRelated(orgId: string) {
    return this.database
      .selectFrom('{table}')
      .innerJoin('related', 'related.{table}_id', '{table}.id')
      .where('{table}.organization_id', '=', orgId)
      .selectAll()
      .execute();
  }

  // Aggregation
  async getStats(orgId: string) {
    return this.database
      .selectFrom('{table}')
      .where('organization_id', '=', orgId)
      .where('deleted_at', 'is', null)
      .select([
        (eb) => eb.fn.count('id').as('total'),
        (eb) => eb.fn.sum('amount').as('sum'),
        (eb) => eb.fn.avg('amount').as('avg'),
      ])
      .executeTakeFirst();
  }
}
```

---

## 🧩 Common Service Patterns

```typescript
// service.ts
export class {Entity}Service {
  // List with caching
  async list(orgId: string, filters: any) {
    const cacheKey = `{entity}:list:${orgId}:${JSON.stringify(filters)}`;
    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(orgId, filters),
      300
    );
  }

  // Get with ownership check
  async get(orgId: string, id: string) {
    const entity = await this.repository.findById(id);
    if (!entity || entity.organization_id !== orgId) {
      throw new NotFoundError('{Entity} not found');
    }
    return entity;
  }

  // Create with validation
  async create(orgId: string, data: any, userId: string) {
    // Business validation
    const existing = await this.repository.findByName(orgId, data.name);
    if (existing) {
      throw new ConflictError('Name already exists');
    }

    const entity = await this.repository.create(
      { ...data, organization_id: orgId },
      userId
    );

    await this.invalidateCache(orgId);
    return entity;
  }

  // Update with validation
  async update(orgId: string, id: string, data: any, userId: string) {
    await this.get(orgId, id); // Ownership check

    const updated = await this.repository.update(id, data, userId);
    if (!updated) {
      throw new NotFoundError('{Entity} not found');
    }

    await this.invalidateCache(orgId);
    return updated;
  }

  // Delete (soft)
  async delete(orgId: string, id: string, userId: string) {
    await this.get(orgId, id);
    await this.repository.softDelete(id, userId);
    await this.invalidateCache(orgId);
  }

  // Cache invalidation
  private async invalidateCache(orgId: string) {
    await cache.deletePattern(`{entity}:*:${orgId}:*`);
  }
}
```

---

## 🛣️ Common Route Patterns

```typescript
// routes.ts
export async function {entity}Routes(app: FastifyInstance) {
  // LIST
  app.get('/api/{entities}', {
    preHandler: [requireAuth(), requireTenantContext(), requirePermission(Permission.{ENTITY}_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { page, limit, search } = request.query as any;

    const result = await {entity}Service.list(organizationId, { page, limit, search });
    return sendPaginated(reply, result.data, result.pagination);
  });

  // GET
  app.get('/api/{entities}/:id', {
    preHandler: [requireAuth(), requireTenantContext(), requirePermission(Permission.{ENTITY}_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };

    const entity = await {entity}Service.get(organizationId, id);
    return sendSuccess(reply, entity);
  });

  // CREATE
  app.post('/api/{entities}', {
    preHandler: [requireAuth(), requireTenantContext(), requirePermission(Permission.{ENTITY}_CREATE)],
    schema: { body: create{Entity}Schema },
  }, async (request, reply) => {
    const { organizationId, user } = request.tenant!;
    const data = create{Entity}Schema.parse(request.body);

    const entity = await {entity}Service.create(organizationId, data, user.id);
    return sendCreated(reply, entity, `/api/{entities}/${entity.id}`);
  });

  // UPDATE
  app.put('/api/{entities}/:id', {
    preHandler: [requireAuth(), requireTenantContext(), requirePermission(Permission.{ENTITY}_UPDATE)],
    schema: { body: update{Entity}Schema },
  }, async (request, reply) => {
    const { organizationId, user } = request.tenant!;
    const { id } = request.params as { id: string };
    const data = update{Entity}Schema.parse(request.body);

    const entity = await {entity}Service.update(organizationId, id, data, user.id);
    return sendSuccess(reply, entity);
  });

  // DELETE
  app.delete('/api/{entities}/:id', {
    preHandler: [requireAuth(), requireTenantContext(), requirePermission(Permission.{ENTITY}_DELETE)],
  }, async (request, reply) => {
    const { organizationId, user } = request.tenant!;
    const { id } = request.params as { id: string };

    await {entity}Service.delete(organizationId, id, user.id);
    return reply.code(204).send();
  });
}
```

---

## 🧪 Test Template

```typescript
// __tests__/{entity}.service.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { {entity}Service } from '../service.js';

describe('{Entity}Service', () => {
  const orgId = 'org-123';
  const userId = 'user-123';

  describe('create', () => {
    it('should create entity', async () => {
      const data = { name: 'Test' };
      const result = await {entity}Service.create(orgId, data, userId);

      expect(result).toBeDefined();
      expect(result.name).toBe('Test');
    });

    it('should throw ConflictError on duplicate', async () => {
      const data = { name: 'Duplicate' };
      await {entity}Service.create(orgId, data, userId);

      await expect(
        {entity}Service.create(orgId, data, userId)
      ).rejects.toThrow('already exists');
    });
  });

  describe('get', () => {
    it('should get entity by id', async () => {
      const created = await {entity}Service.create(orgId, { name: 'Test' }, userId);
      const result = await {entity}Service.get(orgId, created.id);

      expect(result.id).toBe(created.id);
    });

    it('should throw NotFoundError', async () => {
      await expect(
        {entity}Service.get(orgId, 'invalid-id')
      ).rejects.toThrow('not found');
    });
  });
});
```

---

## 🔍 Debugging Checklist

**Route not working?**

- [ ] Did you register the route in `server.ts`?
- [ ] Is the route path correct? (e.g., `/api/{entities}`)
- [ ] Are permissions correct in `permissions.ts`?
- [ ] Is JWT token valid?

**Service error?**

- [ ] Did you import the repository?
- [ ] Is organization ID check present?
- [ ] Are domain errors (NotFoundError) used instead of HTTP errors?

**Repository error?**

- [ ] Does the table exist? (check migration)
- [ ] Is the Kysely schema updated?
- [ ] Are column names snake_case in DB but camelCase in types?

**Type error?**

- [ ] Is shared type exported from `@dl/shared/types`?
- [ ] Is Kysely schema updated with the type?
- [ ] Did you run `pnpm build` in shared package?

**Cache not working?**

- [ ] Is Redis running? (`docker ps`)
- [ ] Is cache key consistent?
- [ ] Did you invalidate cache on writes?

---

## ⚡ Development Workflow

1. **Generate**: `pnpm tsx scripts/generate-feature.ts {name}`
2. **Migrate**: Create migration → `pnpm tsx src/scripts/reset-and-migrate.ts`
3. **Types**: Add to `@dl/shared/types` → update Kysely schema
4. **Repository**: Add custom queries
5. **Service**: Add business logic
6. **Validation**: Customize Zod schemas
7. **Permissions**: Add to `permissions.ts`
8. **Routes**: Register in `server.ts`
9. **AI**: Connect to agent tools
10. **Test**: `curl` or integration tests

**Time: ~30 minutes per feature** ⚡

---

## 📚 File Locations Cheat Sheet

| What          | Where                                              |
| ------------- | -------------------------------------------------- |
| Migrations    | `apps/api/src/infrastructure/database/migrations/` |
| Shared types  | `packages/shared/src/types.ts`                     |
| Kysely schema | `apps/api/src/infrastructure/database/kysely.ts`   |
| Modules       | `apps/api/src/modules/{feature}/`                  |
| Permissions   | `apps/api/src/infrastructure/auth/permissions.ts`  |
| AI tools      | `apps/api/src/infrastructure/ai/agent-tools.ts`    |
| Server        | `apps/api/src/server.ts`                           |
| Generator     | `apps/api/scripts/generate-feature.ts`             |

---

**Pin this to your IDE.** 📌
