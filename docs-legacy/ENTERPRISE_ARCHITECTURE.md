# 🏢 Enterprise Architecture Guide

**Principal Engineer Perspective**

**Goals:** Enterprise-grade, Security, Optimization, Speed, Correctness

---

## 📋 Table of Contents

1. [Infrastructure → Feature Integration](#infrastructure--feature-integration)
2. [Missing Enterprise Features](#missing-enterprise-features)
3. [Frontend Communication](#frontend-communication)
4. [Security Architecture](#security-architecture)
5. [Optimization Strategy](#optimization-strategy)
6. [Correctness Guarantees](#correctness-guarantees)
7. [Implementation Roadmap](#implementation-roadmap)

---

## 🔌 Infrastructure → Feature Integration

### How Infrastructure Connects to Features

```
┌─────────────────────────────────────────────────────────────┐
│                    INFRASTRUCTURE LAYER                      │
│  - Jobs, Events, Cache, Email, AI, WebSocket, Logging       │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Used by ↓
                     │
┌────────────────────┴────────────────────────────────────────┐
│                     FEATURE MODULES                          │
│  - Contacts, Campaigns, Donations, Analytics                │
│                                                              │
│  Each feature:                                               │
│  → Emits domain events                                       │
│  → Schedules background jobs                                 │
│  → Uses caching                                              │
│  → Sends emails                                              │
│  → Logs actions                                              │
│  → Streams via WebSocket                                     │
└──────────────────────────────────────────────────────────────┘
```

### 1. **Events** (Domain Events per Feature)

**Pattern: Event-Driven Architecture**

Each feature emits domain events that other features can subscribe to.

**Example:**

```typescript
// modules/contacts/service.ts
import { eventBus } from '../../infrastructure/events/bus.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create({ ...data, organization_id: orgId }, userId);

    // Emit domain event
    await eventBus.publish('contact.created', {
      contactId: contact.id,
      organizationId: orgId,
      email: contact.email,
      createdBy: userId,
      timestamp: new Date(),
    });

    return contact;
  }
}
```

**Event Handlers:**

```typescript
// modules/analytics/events/contact-created.handler.ts
import { eventBus } from '../../../infrastructure/events/bus.js';

eventBus.subscribe('contact.created', async (event) => {
  // Update analytics dashboard
  await analyticsService.incrementContactCount(event.organizationId);

  // Generate AI embedding for semantic search
  await embeddingsService.generateContactEmbedding(event.contactId);

  // Send welcome email (async via job queue)
  await jobQueue.add('send-welcome-email', {
    contactId: event.contactId,
    email: event.email,
  });
});
```

**Standard Domain Events:**

```typescript
// infrastructure/events/domain-events.ts
export const DomainEvents = {
  // Contacts
  CONTACT_CREATED: 'contact.created',
  CONTACT_UPDATED: 'contact.updated',
  CONTACT_DELETED: 'contact.deleted',

  // Donations
  DONATION_CREATED: 'donation.created',
  DONATION_COMPLETED: 'donation.completed',
  DONATION_FAILED: 'donation.failed',
  DONATION_REFUNDED: 'donation.refunded',

  // Campaigns
  CAMPAIGN_CREATED: 'campaign.created',
  CAMPAIGN_LAUNCHED: 'campaign.launched',
  CAMPAIGN_COMPLETED: 'campaign.completed',
  CAMPAIGN_GOAL_REACHED: 'campaign.goal_reached',

  // AI
  AI_INSIGHT_GENERATED: 'ai.insight_generated',
  EMBEDDING_GENERATED: 'embedding.generated',
} as const;
```

### 2. **Jobs** (Background Processing per Feature)

**Pattern: Job Queue Integration**

Each feature can schedule background jobs for async operations.

**Architecture:**

```typescript
// infrastructure/jobs/index.ts
import Bull from 'bull';
import { env } from '../env.js';

export const createJobQueue = (name: string) => {
  return new Bull(name, {
    redis: env.REDIS_URL,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: true,
      removeOnFail: false,
    },
  });
};

// Queues by feature
export const queues = {
  contacts: createJobQueue('contacts'),
  donations: createJobQueue('donations'),
  campaigns: createJobQueue('campaigns'),
  emails: createJobQueue('emails'),
  analytics: createJobQueue('analytics'),
  ai: createJobQueue('ai'),
};
```

**Usage in Features:**

```typescript
// modules/contacts/service.ts
import { queues } from '../../infrastructure/jobs/index.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create(data, userId);

    // Schedule background jobs
    await queues.contacts.add('generate-embedding', {
      contactId: contact.id,
      organizationId: orgId,
    });

    await queues.emails.add(
      'send-welcome-email',
      {
        email: contact.email,
        firstName: contact.firstName,
      },
      {
        delay: 5000, // 5 second delay
      }
    );

    return contact;
  }
}
```

**Job Workers:**

```typescript
// modules/contacts/jobs/generate-embedding.worker.ts
import { queues } from '../../../infrastructure/jobs/index.js';
import { embeddingsService } from '../../../infrastructure/ai/embeddings.js';

queues.contacts.process('generate-embedding', async (job) => {
  const { contactId, organizationId } = job.data;

  // Generate AI embedding for semantic search
  const contact = await contactRepository.findById(contactId);
  if (!contact) return;

  const text = `${contact.firstName} ${contact.lastName} ${contact.email}`;
  const embedding = await embeddingsService.embed(text);

  await embeddingsService.upsertContactEmbedding(contactId, embedding);
});
```

### 3. **Caching** (Already Integrated)

✅ **Status: Already implemented in service layer**

Each service method uses caching via `cache.getOrSet()`.

### 4. **AI Tools** (Already Integrated)

✅ **Status: Already shown in previous docs**

AI agent tools call service methods directly.

---

## 🎯 Missing Enterprise Features

### What You NEED to Add (Critical)

#### 1. **Feature Flags** ⚠️ **CRITICAL**

**Why:** Enable/disable features per organization, A/B testing, gradual rollouts, kill switches

**Backend Implementation:**

```typescript
// infrastructure/feature-flags/service.ts
export class FeatureFlagService {
  private readonly cache = new Map<string, boolean>();

  async isEnabled(flag: string, organizationId?: string, userId?: string): Promise<boolean> {
    const cacheKey = `flag:${flag}:${organizationId}:${userId}`;

    // Check cache
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // Check database
    const result = await db
      .selectFrom('feature_flags')
      .where('flag_name', '=', flag)
      .where((eb) =>
        eb.or([
          eb('organization_id', '=', organizationId),
          eb('organization_id', 'is', null), // Global flags
        ])
      )
      .where('enabled', '=', true)
      .selectAll()
      .executeTakeFirst();

    const enabled = !!result;
    this.cache.set(cacheKey, enabled);

    return enabled;
  }
}

export const featureFlags = new FeatureFlagService();
```

**Database Schema:**

```sql
CREATE TABLE feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flag_name VARCHAR(100) NOT NULL,
  description TEXT,
  enabled BOOLEAN DEFAULT false,
  organization_id UUID REFERENCES organizations(id), -- NULL = global
  rollout_percentage INTEGER DEFAULT 100, -- 0-100
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_feature_flags_name ON feature_flags(flag_name);
CREATE INDEX idx_feature_flags_org ON feature_flags(organization_id);
```

**Usage in Features:**

```typescript
// modules/contacts/service.ts
import { featureFlags } from '../../infrastructure/feature-flags/service.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create(data, userId);

    // Only generate AI embedding if flag is enabled
    if (await featureFlags.isEnabled('ai-embeddings', orgId)) {
      await queues.ai.add('generate-embedding', { contactId: contact.id });
    }

    // A/B test: new welcome email
    if (await featureFlags.isEnabled('new-welcome-email', orgId)) {
      await emailService.sendTemplate('welcome-v2', contact.email);
    } else {
      await emailService.sendTemplate('welcome-v1', contact.email);
    }

    return contact;
  }
}
```

**Middleware:**

```typescript
// infrastructure/feature-flags/middleware.ts
export function requireFeatureFlag(flag: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { organizationId } = request.tenant || {};

    const enabled = await featureFlags.isEnabled(flag, organizationId);
    if (!enabled) {
      return reply.code(403).send({
        error: {
          message: 'This feature is not enabled for your organization',
          code: 'FEATURE_DISABLED',
          flag,
        },
      });
    }
  };
}
```

**Routes:**

```typescript
// modules/ai/routes.ts
app.post(
  '/api/ai/chat',
  {
    preHandler: [
      requireAuth(),
      requireTenantContext(),
      requireFeatureFlag('ai-assistant'), // ← Feature flag check
    ],
  },
  async (request, reply) => {
    // ...
  }
);
```

#### 2. **Audit Logging** ⚠️ **CRITICAL**

**Why:** Compliance (SOC2, GDPR, HIPAA), security, debugging

**Implementation:**

```typescript
// infrastructure/audit/service.ts
export class AuditService {
  async log(entry: AuditLogEntry): Promise<void> {
    await db
      .insertInto('audit_logs')
      .values({
        id: crypto.randomUUID(),
        organization_id: entry.organizationId,
        user_id: entry.userId,
        action: entry.action,
        resource_type: entry.resourceType,
        resource_id: entry.resourceId,
        changes: JSON.stringify(entry.changes),
        ip_address: entry.ipAddress,
        user_agent: entry.userAgent,
        created_at: new Date(),
      })
      .execute();
  }

  async query(filters: AuditLogFilters): Promise<AuditLogEntry[]> {
    return db
      .selectFrom('audit_logs')
      .where('organization_id', '=', filters.organizationId)
      .where('created_at', '>=', filters.startDate)
      .where('created_at', '<=', filters.endDate)
      .selectAll()
      .execute();
  }
}

export const auditLog = new AuditService();
```

**Schema:**

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id),
  user_id UUID REFERENCES users(id),
  action VARCHAR(50) NOT NULL, -- 'create', 'update', 'delete', 'read'
  resource_type VARCHAR(50) NOT NULL, -- 'contact', 'donation', etc.
  resource_id UUID,
  changes JSONB, -- { before: {...}, after: {...} }
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_audit_logs_org ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
```

**Usage in Features:**

```typescript
// modules/contacts/service.ts
import { auditLog } from '../../infrastructure/audit/service.js';

export class ContactService {
  async updateContact(orgId: string, id: string, data: UpdateContactDto, userId: string) {
    const before = await this.repository.findById(id);
    const after = await this.repository.update(id, data, userId);

    // Audit log
    await auditLog.log({
      organizationId: orgId,
      userId,
      action: 'update',
      resourceType: 'contact',
      resourceId: id,
      changes: { before, after },
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return after;
  }
}
```

#### 3. **Idempotency Keys** ⚠️ **CRITICAL** (for payments/donations)

**Why:** Prevent duplicate charges, ensure exactly-once processing

**Implementation:**

```typescript
// infrastructure/http/idempotency.ts
export function requireIdempotencyKey() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const key = request.headers['idempotency-key'] as string;

    if (!key) {
      return reply.code(400).send({
        error: { message: 'Idempotency-Key header required', code: 'MISSING_IDEMPOTENCY_KEY' },
      });
    }

    // Check if this key was already processed
    const existing = await db
      .selectFrom('idempotency_keys')
      .where('key', '=', key)
      .where('created_at', '>', sql`NOW() - INTERVAL '24 hours'`)
      .selectAll()
      .executeTakeFirst();

    if (existing) {
      // Return cached response
      return reply.code(existing.status_code).send(JSON.parse(existing.response_body));
    }

    // Store key for later
    (request as any).idempotencyKey = key;
  };
}
```

**Usage:**

```typescript
// modules/donations/routes.ts
app.post(
  '/api/donations',
  {
    preHandler: [
      requireAuth(),
      requireTenantContext(),
      requireIdempotencyKey(), // ← Idempotency
    ],
  },
  async (request, reply) => {
    const donation = await donationService.create(/* ... */);

    // Store response for idempotency
    await storeIdempotencyResponse(request.idempotencyKey, 201, donation);

    return sendCreated(reply, donation);
  }
);
```

#### 4. **Rate Limiting** (Per Organization) ⚠️ **IMPORTANT**

**Why:** Prevent abuse, ensure fair usage, cost control (especially for AI)

```typescript
// infrastructure/http/rate-limit.ts
import rateLimit from '@fastify/rate-limit';

export const orgRateLimit = (max: number, window: string) => {
  return rateLimit({
    max,
    timeWindow: window,
    keyGenerator: (request) => {
      // Rate limit per organization
      return request.tenant?.organizationId || request.ip;
    },
    errorResponseBuilder: () => ({
      error: {
        message: 'Rate limit exceeded',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: 60,
      },
    }),
  });
};

export const aiRateLimit = orgRateLimit(100, '1 hour'); // 100 AI requests per hour per org
```

**Usage:**

```typescript
// modules/ai/routes.ts
app.post(
  '/api/ai/chat',
  {
    preHandler: [requireAuth(), aiRateLimit],
  },
  async (request, reply) => {
    // ...
  }
);
```

#### 5. **API Versioning** 📌 **IMPORTANT**

**Why:** Breaking changes, backward compatibility

**Strategy: URL Versioning**

```typescript
// server.ts
import { contactRoutesV1 } from './modules/contacts/routes.v1.js';
import { contactRoutesV2 } from './modules/contacts/routes.v2.js';

// V1 routes
await server.register(contactRoutesV1, { prefix: '/api/v1' });

// V2 routes (with breaking changes)
await server.register(contactRoutesV2, { prefix: '/api/v2' });

// Default to latest
await server.register(contactRoutesV2, { prefix: '/api' });
```

#### 6. **Health Checks** (Per Feature) 📌 **IMPORTANT**

**Why:** Monitoring, load balancers, observability

```typescript
// infrastructure/health/checks.ts
export class HealthCheckService {
  private checks: Map<string, () => Promise<boolean>> = new Map();

  register(name: string, check: () => Promise<boolean>) {
    this.checks.set(name, check);
  }

  async runAll(): Promise<HealthStatus> {
    const results: Record<string, boolean> = {};

    for (const [name, check] of this.checks.entries()) {
      try {
        results[name] = await check();
      } catch {
        results[name] = false;
      }
    }

    const healthy = Object.values(results).every((r) => r);

    return {
      status: healthy ? 'healthy' : 'degraded',
      checks: results,
      timestamp: new Date().toISOString(),
    };
  }
}

export const healthChecks = new HealthCheckService();
```

**Feature Health Checks:**

```typescript
// modules/contacts/health.ts
import { healthChecks } from '../../infrastructure/health/checks.js';

healthChecks.register('contacts-database', async () => {
  const result = await contactRepository.count('test-org-id');
  return result >= 0;
});

healthChecks.register('contacts-cache', async () => {
  return cache.has('test-key');
});
```

**Endpoint:**

```typescript
// server.ts
app.get('/health', async () => {
  const health = await healthChecks.runAll();
  const statusCode = health.status === 'healthy' ? 200 : 503;
  return reply.code(statusCode).send(health);
});
```

#### 7. **Metrics** (Per Feature) 📊 **IMPORTANT**

**Why:** Performance monitoring, alerting, capacity planning

```typescript
// infrastructure/observability/metrics.ts
import { Counter, Histogram, Gauge } from 'prom-client';

export class MetricsService {
  // Request metrics
  httpRequestDuration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration',
    labelNames: ['method', 'route', 'status_code'],
  });

  httpRequestTotal = new Counter({
    name: 'http_request_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
  });

  // Feature-specific metrics
  contactsCreated = new Counter({
    name: 'contacts_created_total',
    help: 'Total contacts created',
    labelNames: ['organization_id'],
  });

  donationsProcessed = new Counter({
    name: 'donations_processed_total',
    help: 'Total donations processed',
    labelNames: ['organization_id', 'status'],
  });

  aiRequestDuration = new Histogram({
    name: 'ai_request_duration_seconds',
    help: 'AI request duration',
    labelNames: ['operation'],
  });

  activeWebsocketConnections = new Gauge({
    name: 'websocket_connections_active',
    help: 'Active WebSocket connections',
  });
}

export const metrics = new MetricsService();
```

**Usage:**

```typescript
// modules/contacts/service.ts
import { metrics } from '../../infrastructure/observability/metrics.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create(data, userId);

    // Increment metric
    metrics.contactsCreated.inc({ organization_id: orgId });

    return contact;
  }
}
```

**Prometheus Endpoint:**

```typescript
// server.ts
import { register } from 'prom-client';

app.get('/metrics', async (request, reply) => {
  reply.header('Content-Type', register.contentType);
  return register.metrics();
});
```

#### 8. **Webhooks** (Outbound) 📡 **NICE-TO-HAVE**

**Why:** Integrate with external systems, event notifications

```typescript
// infrastructure/webhooks/service.ts
export class WebhookService {
  async send(
    organizationId: string,
    event: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    // Get webhook URLs for this org
    const webhooks = await db
      .selectFrom('webhooks')
      .where('organization_id', '=', organizationId)
      .where('event', '=', event)
      .where('enabled', '=', true)
      .selectAll()
      .execute();

    // Send to all registered webhooks
    await Promise.allSettled(
      webhooks.map((webhook) => this.sendWebhook(webhook.url, payload, webhook.secret))
    );
  }

  private async sendWebhook(url: string, payload: any, secret: string) {
    const signature = this.generateSignature(payload, secret);

    await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
      },
      body: JSON.stringify(payload),
    });
  }
}
```

**Usage:**

```typescript
// modules/donations/service.ts
eventBus.subscribe('donation.completed', async (event) => {
  await webhookService.send(event.organizationId, 'donation.completed', {
    donationId: event.donationId,
    amount: event.amount,
    timestamp: new Date(),
  });
});
```

---

## 🌐 Frontend Communication

### API Design Standards

#### 1. **REST API Structure**

**URL Patterns:**

```
/api/{version}/{resource}/{id?}/{action?}

Examples:
GET    /api/v1/contacts
GET    /api/v1/contacts/:id
POST   /api/v1/contacts
PUT    /api/v1/contacts/:id
DELETE /api/v1/contacts/:id
POST   /api/v1/contacts/:id/merge
GET    /api/v1/contacts/:id/donations
```

#### 2. **Response Format** (Standardized)

**Success Response:**

```typescript
{
  "success": true,
  "data": { /* entity or entities */ },
  "meta": {
    "requestId": "req_123",
    "timestamp": "2026-02-16T10:00:00Z"
  }
}
```

**Paginated Response:**

```typescript
{
  "success": true,
  "data": [ /* array of entities */ ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  },
  "meta": {
    "requestId": "req_123",
    "timestamp": "2026-02-16T10:00:00Z"
  }
}
```

**Error Response:**

```typescript
{
  "success": false,
  "error": {
    "message": "Contact not found",
    "code": "CONTACT_NOT_FOUND",
    "statusCode": 404,
    "details": { /* optional validation errors */ }
  },
  "meta": {
    "requestId": "req_123",
    "timestamp": "2026-02-16T10:00:00Z"
  }
}
```

#### 3. **Real-Time Communication** (WebSocket)

**Use WebSocket For:**

- AI streaming responses (token-by-token)
- Real-time dashboard updates
- Live donation notifications
- Collaborative editing

**Use REST For:**

- CRUD operations
- Historical data queries
- File uploads

**WebSocket Protocol:**

```typescript
// Client → Server
{
  "type": "subscribe",
  "channel": "donations:org-123",
  "token": "jwt_token"
}

// Server → Client
{
  "type": "donation.created",
  "data": {
    "donationId": "don_123",
    "amount": 100,
    "timestamp": "2026-02-16T10:00:00Z"
  }
}
```

#### 4. **GraphQL vs REST** (Recommendation)

**For this project: Use REST**

**Why:**

- ✅ Simpler for 3 apps (admin, org, donor)
- ✅ Better caching with HTTP
- ✅ Easier to version
- ✅ Lower complexity
- ✅ Better for file uploads

**When to consider GraphQL:**

- Complex, nested queries
- Mobile apps (reduce overfetching)
- 10+ different clients

#### 5. **CORS Configuration**

**Already implemented, but verify:**

```typescript
// server.ts
await server.register(cors, {
  origin: [
    'http://localhost:3000', // Org app (dev)
    'http://localhost:3002', // Donor app (dev)
    'http://localhost:3003', // Admin app (dev)
    'https://app.donorlens.com', // Org app (prod)
    'https://donate.donorlens.com', // Donor app (prod)
    'https://admin.donorlens.com', // Admin app (prod)
  ],
  credentials: true, // Allow cookies
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
});
```

#### 6. **Frontend SDK** (TypeScript Client)

**Generate type-safe client:**

```typescript
// packages/api-client/src/index.ts
export class DonorLensClient {
  constructor(
    private baseURL: string,
    private token: string
  ) {}

  contacts = {
    list: (filters?: ContactFilters) => this.get<PaginatedResponse<Contact>>('/contacts', filters),

    get: (id: string) => this.get<Contact>(`/contacts/${id}`),

    create: (data: CreateContactDto) => this.post<Contact>('/contacts', data),

    update: (id: string, data: UpdateContactDto) => this.put<Contact>(`/contacts/${id}`, data),

    delete: (id: string) => this.delete(`/contacts/${id}`),
  };

  // Auto-generated from OpenAPI spec
}
```

---

## 🔒 Security Architecture

### Critical Security Measures

#### 1. **Input Validation** ✅ (Already have - Zod)

```typescript
// All inputs validated via Zod schemas
createContactSchema.parse(request.body);
```

#### 2. **SQL Injection Prevention** ✅ (Already have - Kysely)

```typescript
// Kysely uses parameterized queries
db.selectFrom('contacts').where('id', '=', userId); // Safe
```

#### 3. **XSS Prevention** ⚠️ **ADD THIS**

**Sanitize HTML inputs:**

```typescript
import sanitizeHtml from 'sanitize-html';

export const sanitizeInput = (input: string): string => {
  return sanitizeHtml(input, {
    allowedTags: [], // Strip all HTML
    allowedAttributes: {},
  });
};
```

**Use in validation:**

```typescript
export const createContactSchema = z.object({
  firstName: z.string().transform(sanitizeInput),
  lastName: z.string().transform(sanitizeInput),
});
```

#### 4. **CSRF Protection** ✅ (Already have)

#### 5. **Rate Limiting** ✅ (Already have globally, need per-org)

#### 6. **API Key Management** ⚠️ **ADD THIS**

**For API access (programmatic access):**

```sql
CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  key_hash VARCHAR(64) NOT NULL, -- SHA-256 hash
  name VARCHAR(100) NOT NULL,
  scopes TEXT[] DEFAULT '{}', -- ['contacts:read', 'donations:write']
  last_used_at TIMESTAMP,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_api_keys_hash ON api_keys(key_hash);
```

#### 7. **Data Encryption at Rest** ⚠️ **CRITICAL** (for PII)

**Encrypt sensitive fields:**

```typescript
// infrastructure/encryption/service.ts
import crypto from 'crypto';

export class EncryptionService {
  private algorithm = 'aes-256-gcm';
  private key = Buffer.from(env.ENCRYPTION_KEY, 'hex');

  encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${encrypted.toString('hex')}:${authTag.toString('hex')}`;
  }

  decrypt(encryptedText: string): string {
    const [ivHex, encryptedHex, authTagHex] = encryptedText.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
    decipher.setAuthTag(authTag);

    return decipher.update(encrypted) + decipher.final('utf8');
  }
}

export const encryption = new EncryptionService();
```

**Use for PII:**

```typescript
// modules/contacts/service.ts
async createContact(orgId: string, data: CreateContactDto, userId: string) {
  const contact = await this.repository.create({
    ...data,
    ssn: data.ssn ? encryption.encrypt(data.ssn) : null, // Encrypt SSN
    email: data.email, // Email not encrypted (searchable)
  }, userId);

  return contact;
}
```

#### 8. **PII Handling** ⚠️ **CRITICAL**

**Mark PII fields in database:**

```sql
COMMENT ON COLUMN contacts.email IS 'PII: Email address';
COMMENT ON COLUMN contacts.phone IS 'PII: Phone number';
COMMENT ON COLUMN contacts.address_line1 IS 'PII: Street address';
```

**GDPR Compliance:**

```typescript
// modules/contacts/service.ts
export class ContactService {
  async anonymizeContact(contactId: string): Promise<void> {
    // GDPR right to be forgotten
    await this.repository.update(contactId, {
      email: `deleted-${contactId}@anonymized.com`,
      first_name: 'DELETED',
      last_name: 'DELETED',
      phone: null,
      address_line1: null,
      address_line2: null,
      city: null,
      state: null,
      postal_code: null,
    });
  }

  async exportContactData(contactId: string): Promise<ContactExport> {
    // GDPR right to data portability
    const contact = await this.repository.findById(contactId);
    const donations = await donationRepository.findByContact(contactId);

    return {
      contact,
      donations,
      exportedAt: new Date(),
    };
  }
}
```

---

## ⚡ Optimization Strategy

### Database Optimization

#### 1. **Indexes** ✅ (Already have basic ones)

**Add composite indexes for common queries:**

```sql
-- Common query: List contacts by organization with filters
CREATE INDEX idx_contacts_org_created
  ON contacts(organization_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- Search by email
CREATE INDEX idx_contacts_org_email
  ON contacts(organization_id, email)
  WHERE deleted_at IS NULL;

-- Filter by tags
CREATE INDEX idx_contacts_tags
  ON contacts USING GIN(tags);

-- Analytics queries
CREATE INDEX idx_donations_org_date
  ON donations(organization_id, created_at DESC)
  WHERE status = 'completed';
```

#### 2. **Connection Pooling** ✅ (Already have via pg pool)

#### 3. **Query Optimization**

**Use materialized views for analytics:**

```sql
CREATE MATERIALIZED VIEW contact_stats AS
SELECT
  organization_id,
  COUNT(*) as total_contacts,
  COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days') as new_contacts_30d,
  COUNT(*) FILTER (WHERE tags @> ARRAY['donor']) as total_donors
FROM contacts
WHERE deleted_at IS NULL
GROUP BY organization_id;

CREATE UNIQUE INDEX idx_contact_stats_org ON contact_stats(organization_id);

-- Refresh every hour
CREATE OR REPLACE FUNCTION refresh_contact_stats()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY contact_stats;
END;
$$ LANGUAGE plpgsql;
```

#### 4. **Caching Strategy** (Multi-Layer)

**3-Tier Caching:**

```
┌─────────────────────────────────────┐
│  L1: In-Memory (Process)            │  ← 10ms, small data
├─────────────────────────────────────┤
│  L2: Redis (Shared)                 │  ← 50ms, medium data
├─────────────────────────────────────┤
│  L3: Database (PostgreSQL)          │  ← 100ms+, source of truth
└─────────────────────────────────────┘
```

**Implementation:**

```typescript
// infrastructure/cache/multi-tier.ts
export class MultiTierCache {
  private l1 = new Map<string, any>(); // In-memory

  async get<T>(key: string): Promise<T | null> {
    // L1: Check in-memory
    if (this.l1.has(key)) {
      return this.l1.get(key);
    }

    // L2: Check Redis
    const redisValue = await cache.get(key);
    if (redisValue) {
      this.l1.set(key, redisValue); // Populate L1
      return redisValue;
    }

    return null;
  }

  async set<T>(key: string, value: T, ttl: number): Promise<void> {
    // Set in both layers
    this.l1.set(key, value);
    await cache.set(key, value, ttl);
  }
}
```

### API Response Optimization

#### 1. **Lazy Loading / Pagination** ✅ (Already have)

#### 2. **Field Selection** (Partial Responses)

**Allow clients to request specific fields:**

```typescript
// GET /api/contacts?fields=id,firstName,lastName,email

app.get('/api/contacts', async (request, reply) => {
  const { fields } = request.query as { fields?: string };
  const selectedFields = fields?.split(',') || [];

  const contacts = await contactRepository.findAll(orgId);

  if (selectedFields.length > 0) {
    // Return only requested fields
    return contacts.map((c) => pick(c, selectedFields));
  }

  return contacts;
});
```

#### 3. **ETags / Conditional Requests**

```typescript
// infrastructure/http/etag.ts
export function withETag() {
  return (request: FastifyRequest, reply: FastifyReply, next: Function) => {
    const etag = generateETag(reply.payload);
    reply.header('ETag', etag);

    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).send(); // Not Modified
    }

    next();
  };
}
```

---

## ✅ Correctness Guarantees

### Transaction Handling

**Use transactions for multi-step operations:**

```typescript
// modules/donations/service.ts
export class DonationService {
  async createDonation(orgId: string, data: CreateDonationDto): Promise<Donation> {
    return db.transaction().execute(async (trx) => {
      // 1. Create donation
      const donation = await trx
        .insertInto('donations')
        .values({ ...data, organization_id: orgId, status: 'pending' })
        .returningAll()
        .executeTakeFirstOrThrow();

      // 2. Update campaign progress
      await trx
        .updateTable('campaigns')
        .set({
          amount_raised: sql`amount_raised + ${data.amount}`,
          donor_count: sql`donor_count + 1`,
        })
        .where('id', '=', data.campaignId)
        .execute();

      // 3. Update contact donation count
      await trx
        .updateTable('contacts')
        .set({
          total_donated: sql`total_donated + ${data.amount}`,
        })
        .where('id', '=', data.contactId)
        .execute();

      return donation;
    });
  }
}
```

### Retry Logic

**For external API calls:**

```typescript
// infrastructure/retry/service.ts
export async function withRetry<T>(
  fn: () => Promise<T>,
  options = { maxAttempts: 3, backoff: 1000 }
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= options.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt < options.maxAttempts) {
        const delay = options.backoff * Math.pow(2, attempt - 1);
        await sleep(delay);
      }
    }
  }

  throw lastError!;
}
```

**Usage:**

```typescript
// Stripe payment
const charge = await withRetry(() => stripe.charges.create({ amount, currency }), {
  maxAttempts: 3,
  backoff: 2000,
});
```

### Circuit Breakers

**Prevent cascading failures:**

```typescript
// infrastructure/circuit-breaker/service.ts
export class CircuitBreaker {
  private failures = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private lastFailureTime?: Date;

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (this.shouldRetry()) {
        this.state = 'half-open';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    this.state = 'closed';
  }

  private onFailure() {
    this.failures++;
    this.lastFailureTime = new Date();

    if (this.failures >= 5) {
      this.state = 'open';
    }
  }

  private shouldRetry(): boolean {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return this.lastFailureTime! < fiveMinutesAgo;
  }
}
```

---

## 🗺️ Implementation Roadmap

### Phase 1: Critical Features (Week 1)

Priority: Security & Correctness

- [ ] Feature flags system
- [ ] Audit logging
- [ ] Idempotency keys (for donations)
- [ ] Enhanced rate limiting (per org)
- [ ] Transaction handling in critical flows

### Phase 2: Optimization (Week 2)

Priority: Performance

- [ ] Multi-tier caching
- [ ] Database indexes optimization
- [ ] Materialized views for analytics
- [ ] Connection pooling tuning
- [ ] Query optimization

### Phase 3: Observability (Week 3)

Priority: Monitoring & Debugging

- [ ] Metrics (Prometheus)
- [ ] Health checks per feature
- [ ] Distributed tracing (OpenTelemetry)
- [ ] Error tracking (Sentry)
- [ ] Log aggregation

### Phase 4: Advanced Features (Week 4)

Priority: Enterprise

- [ ] API versioning
- [ ] Webhooks (outbound)
- [ ] Data encryption at rest
- [ ] GDPR compliance tools
- [ ] API key management

---

## 📊 Success Metrics

### Performance Targets

| Metric                    | Target  | Critical |
| ------------------------- | ------- | -------- |
| API Response Time (p95)   | < 200ms | < 500ms  |
| Database Query Time (p95) | < 100ms | < 300ms  |
| Cache Hit Rate            | > 80%   | > 60%    |
| WebSocket Latency         | < 50ms  | < 100ms  |
| AI Response (first token) | < 500ms | < 1s     |

### Security Metrics

| Metric               | Target |
| -------------------- | ------ |
| Failed Auth Attempts | < 1%   |
| Rate Limit Hits      | < 5%   |
| Audit Log Coverage   | 100%   |
| PII Encryption       | 100%   |

### Reliability Metrics

| Metric                   | Target   |
| ------------------------ | -------- |
| Uptime                   | 99.9%    |
| Error Rate               | < 0.1%   |
| Transaction Success Rate | > 99.99% |

---

## ✅ Final Recommendations

### MUST HAVE (Critical)

1. ✅ **Feature Flags** - Control rollouts, A/B test, kill switches
2. ✅ **Audit Logging** - Compliance, security, debugging
3. ✅ **Idempotency** - Prevent duplicate charges
4. ✅ **Rate Limiting (per org)** - Fair usage, cost control
5. ✅ **Transactions** - Data consistency
6. ✅ **PII Encryption** - Security compliance

### SHOULD HAVE (Important)

7. ✅ **Metrics** - Performance monitoring
8. ✅ **Health Checks** - Observability
9. ✅ **API Versioning** - Backward compatibility
10. ✅ **GDPR Tools** - Data privacy

### NICE TO HAVE (Future)

11. ⭕ **Webhooks** - External integrations
12. ⭕ **Circuit Breakers** - Resilience
13. ⭕ **GraphQL** - If needed for mobile
14. ⭕ **API Keys** - Programmatic access

---

**You now have a complete enterprise architecture roadmap.** 🚀

Focus on Phase 1 (Critical Features) first, then optimize and add observability.
