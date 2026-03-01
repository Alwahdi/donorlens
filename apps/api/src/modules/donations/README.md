# Donation Module

Enterprise-grade donations management with full CRUD operations, audit logging, and event-driven architecture.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   API Routes                         │
│  • GET    /api/donations                       │
│  • GET    /api/donations/:id                   │
│  • POST   /api/donations                       │
│  • PUT    /api/donations/:id                   │
│  • DELETE /api/donations/:id                   │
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
│  • Table: donations                            │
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

### List Donations

```bash
curl -X GET http://localhost:4000/api/donations?page=1&limit=20&search=term \
  -H "Authorization: Bearer ${TOKEN}"
```

### Create Donation

```bash
curl -X POST http://localhost:4000/api/donations \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Idempotency-Key: ${UUID}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Example Donation",
    "description": "Description here"
  }'
```

### Update Donation

```bash
curl -X PUT http://localhost:4000/api/donations/${ID} \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Name"
  }'
```

### Delete Donation

```bash
curl -X DELETE http://localhost:4000/api/donations/${ID} \
  -H "Authorization: Bearer ${TOKEN}"
```

## Domain Events

This module publishes the following domain events:

- **`donation.created`**: When a new donation is created
- **`donation.updated`**: When a donation is updated
- **`donation.deleted`**: When a donation is soft deleted

### Event Payload Example

```typescript
{
  donationId: "uuid",
  organizationId: "uuid",
  userId: "uuid",
  data: { /* donation object */ },
  changes: { /* for updates only */ }
}
```

### Event Handlers

Located in: `src/infrastructure/events/handlers/donation-handlers.ts`

Add side effects like:

- Generate embeddings for semantic search
- Send notifications
- Trigger webhooks
- Update analytics

## Database Schema

```sql
CREATE TABLE donations (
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
DONATION_READ = 'donation:read';
DONATION_CREATE = 'donation:create';
DONATION_UPDATE = 'donation:update';
DONATION_DELETE = 'donation:delete';
```

## Testing

Run tests:

```bash
pnpm test src/modules/donations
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
