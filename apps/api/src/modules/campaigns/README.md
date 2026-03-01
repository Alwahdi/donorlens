# Campaign Module

Enterprise-grade campaigns management with full CRUD operations, audit logging, and event-driven architecture.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   API Routes                         │
│  • GET    /api/campaigns                       │
│  • GET    /api/campaigns/:id                   │
│  • POST   /api/campaigns                       │
│  • PUT    /api/campaigns/:id                   │
│  • DELETE /api/campaigns/:id                   │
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
│  • Table: campaigns                            │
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

### List Campaigns

```bash
curl -X GET http://localhost:4000/api/campaigns?page=1&limit=20&search=term \
  -H "Authorization: Bearer ${TOKEN}"
```

### Create Campaign

```bash
curl -X POST http://localhost:4000/api/campaigns \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Idempotency-Key: ${UUID}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Example Campaign",
    "description": "Description here"
  }'
```

### Update Campaign

```bash
curl -X PUT http://localhost:4000/api/campaigns/${ID} \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Name"
  }'
```

### Delete Campaign

```bash
curl -X DELETE http://localhost:4000/api/campaigns/${ID} \
  -H "Authorization: Bearer ${TOKEN}"
```

## Domain Events

This module publishes the following domain events:

- **`campaign.created`**: When a new campaign is created
- **`campaign.updated`**: When a campaign is updated
- **`campaign.deleted`**: When a campaign is soft deleted

### Event Payload Example

```typescript
{
  campaignId: "uuid",
  organizationId: "uuid",
  userId: "uuid",
  data: { /* campaign object */ },
  changes: { /* for updates only */ }
}
```

### Event Handlers

Located in: `src/infrastructure/events/handlers/campaign-handlers.ts`

Add side effects like:

- Generate embeddings for semantic search
- Send notifications
- Trigger webhooks
- Update analytics

## Database Schema

```sql
CREATE TABLE campaigns (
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
CAMPAIGN_READ = 'campaign:read';
CAMPAIGN_CREATE = 'campaign:create';
CAMPAIGN_UPDATE = 'campaign:update';
CAMPAIGN_DELETE = 'campaign:delete';
```

## Testing

Run tests:

```bash
pnpm test src/modules/campaigns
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
