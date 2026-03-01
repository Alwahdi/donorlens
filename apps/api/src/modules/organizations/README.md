# Organization Module

Enterprise-grade organizations management with full CRUD operations, audit logging, and event-driven architecture.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   API Routes                         │
│  • GET    /api/organizations                       │
│  • GET    /api/organizations/:id                   │
│  • POST   /api/organizations                       │
│  • PUT    /api/organizations/:id                   │
│  • DELETE /api/organizations/:id                   │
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
│  • Table: organizations                            │
│  • RLS policies                                      │
│  • Indexes                                           │
│  • Triggers                                          │
└─────────────────────────────────────────────────────┘
```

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

### List Organizations

```bash
curl -X GET http://localhost:4000/api/organizations?page=1&limit=20&search=term \
  -H "Authorization: Bearer ${TOKEN}"
```

### Create Organization

```bash
curl -X POST http://localhost:4000/api/organizations \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Idempotency-Key: ${UUID}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Example Organization",
    "description": "Description here"
  }'
```

### Update Organization

```bash
curl -X PUT http://localhost:4000/api/organizations/${ID} \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Name"
  }'
```

### Delete Organization

```bash
curl -X DELETE http://localhost:4000/api/organizations/${ID} \
  -H "Authorization: Bearer ${TOKEN}"
```

## Domain Events

This module publishes the following domain events:

- **`organization.created`**: When a new organization is created
- **`organization.updated`**: When a organization is updated
- **`organization.deleted`**: When a organization is soft deleted

### Event Payload Example

```typescript
{
  organizationId: "uuid",
  organizationId: "uuid",
  userId: "uuid",
  data: { /* organization object */ },
  changes: { /* for updates only */ }
}
```

### Event Handlers

Located in: `src/infrastructure/events/handlers/organization-handlers.ts`

Add side effects like:

- Generate embeddings for semantic search
- Send notifications
- Trigger webhooks
- Update analytics

## Database Schema

```sql
CREATE TABLE organizations (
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
```

**Indexes:**

- `organization_id` - Multi-tenant isolation
- `created_at` - Sorting
- `name` - Lookups
- Full-text search index

## Permissions

Required permissions in `src/infrastructure/auth/permissions.ts`:

```typescript
ORGANIZATION_READ = 'organization:read';
ORGANIZATION_CREATE = 'organization:create';
ORGANIZATION_UPDATE = 'organization:update';
ORGANIZATION_DELETE = 'organization:delete';
```

## Testing

Run tests:

```bash
pnpm test src/modules/organizations
```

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
