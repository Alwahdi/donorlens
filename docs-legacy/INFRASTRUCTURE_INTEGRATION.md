# 🔌 Infrastructure Integration Patterns

**How Infrastructure Components Connect to Features**

---

## 🎯 Overview

Every feature module can use any infrastructure component. Here's the complete integration pattern.

```
┌───────────────────────────────────────────────────────────┐
│                    INFRASTRUCTURE                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │
│  │  Events  │ │   Jobs   │ │  Cache   │ │   AI     │    │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘    │
│       │            │            │            │           │
└───────┼────────────┼────────────┼────────────┼───────────┘
        │            │            │            │
        └────────────┴────────────┴────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ▼                         ▼
┌──────────────┐          ┌──────────────┐
│  Contacts    │          │  Donations   │
│   Module     │          │    Module    │
└──────────────┘          └──────────────┘
```

---

## 📢 Event Integration

### Step 1: Define Domain Events

**File:** `infrastructure/events/domain-events.ts`

```typescript
/**
 * Domain Events Registry
 *
 * All events across the system.
 */

export const DomainEvents = {
  // Contacts
  CONTACT_CREATED: 'contact.created',
  CONTACT_UPDATED: 'contact.updated',
  CONTACT_DELETED: 'contact.deleted',
  CONTACT_MERGED: 'contact.merged',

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
  SEGMENT_UPDATED: 'segment.updated',
} as const;

export type DomainEvent = (typeof DomainEvents)[keyof typeof DomainEvents];
```

### Step 2: Event Bus Implementation

**File:** `infrastructure/events/bus.ts`

```typescript
/**
 * Event Bus
 *
 * Publish-subscribe pattern for domain events.
 */

type EventHandler = (payload: any) => Promise<void>;

class EventBus {
  private handlers = new Map<string, EventHandler[]>();

  /**
   * Subscribe to an event
   */
  subscribe(event: DomainEvent, handler: EventHandler): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push(handler);
  }

  /**
   * Publish an event
   */
  async publish(event: DomainEvent, payload: any): Promise<void> {
    const handlers = this.handlers.get(event) || [];

    // Execute all handlers in parallel
    await Promise.allSettled(
      handlers.map((handler) =>
        handler(payload).catch((error) => {
          logger.error({ error, event, payload }, 'Event handler failed');
        })
      )
    );
  }

  /**
   * Unsubscribe from an event
   */
  unsubscribe(event: DomainEvent, handler: EventHandler): void {
    const handlers = this.handlers.get(event) || [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
    }
  }
}

export const eventBus = new EventBus();
```

### Step 3: Publish Events from Features

**File:** `modules/contacts/service.ts`

```typescript
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create({ ...data, organization_id: orgId }, userId);

    // Publish event
    await eventBus.publish(DomainEvents.CONTACT_CREATED, {
      contactId: contact.id,
      organizationId: orgId,
      email: contact.email,
      firstName: contact.first_name,
      lastName: contact.last_name,
      createdBy: userId,
      timestamp: new Date(),
    });

    return contact;
  }

  async updateContact(orgId: string, id: string, data: UpdateContactDto, userId: string) {
    const before = await this.repository.findById(id);
    const after = await this.repository.update(id, data, userId);

    await eventBus.publish(DomainEvents.CONTACT_UPDATED, {
      contactId: id,
      organizationId: orgId,
      before,
      after,
      updatedBy: userId,
      timestamp: new Date(),
    });

    return after!;
  }

  async deleteContact(orgId: string, id: string, userId: string) {
    await this.repository.softDelete(id, userId);

    await eventBus.publish(DomainEvents.CONTACT_DELETED, {
      contactId: id,
      organizationId: orgId,
      deletedBy: userId,
      timestamp: new Date(),
    });
  }
}
```

### Step 4: Subscribe to Events

**File:** `modules/analytics/events/contact-events.handler.ts`

```typescript
import { eventBus } from '../../../infrastructure/events/bus.js';
import { DomainEvents } from '../../../infrastructure/events/domain-events.js';
import { analyticsService } from '../service.js';

/**
 * Contact Events Handler
 *
 * Updates analytics when contacts change.
 */

// Contact created
eventBus.subscribe(DomainEvents.CONTACT_CREATED, async (event) => {
  await analyticsService.incrementContactCount(event.organizationId);
  logger.info({ contactId: event.contactId }, 'Analytics updated for new contact');
});

// Contact deleted
eventBus.subscribe(DomainEvents.CONTACT_DELETED, async (event) => {
  await analyticsService.decrementContactCount(event.organizationId);
});
```

**File:** `modules/ai/events/contact-events.handler.ts`

```typescript
import { eventBus } from '../../../infrastructure/events/bus.js';
import { DomainEvents } from '../../../infrastructure/events/domain-events.js';
import { queues } from '../../../infrastructure/jobs/index.js';

/**
 * AI Events Handler
 *
 * Generate embeddings when contacts change.
 */

eventBus.subscribe(DomainEvents.CONTACT_CREATED, async (event) => {
  // Schedule background job to generate embedding
  await queues.ai.add('generate-contact-embedding', {
    contactId: event.contactId,
    organizationId: event.organizationId,
  });
});

eventBus.subscribe(DomainEvents.CONTACT_UPDATED, async (event) => {
  // Regenerate embedding if name or email changed
  if (
    event.before.email !== event.after.email ||
    event.before.first_name !== event.after.first_name ||
    event.before.last_name !== event.after.last_name
  ) {
    await queues.ai.add('generate-contact-embedding', {
      contactId: event.contactId,
      organizationId: event.organizationId,
    });
  }
});
```

### Step 5: Register Event Handlers

**File:** `infrastructure/events/register-handlers.ts`

```typescript
/**
 * Register Event Handlers
 *
 * Import all event handlers to ensure they're subscribed.
 */

// Analytics handlers
import '../modules/analytics/events/contact-events.handler.js';
import '../modules/analytics/events/donation-events.handler.js';

// AI handlers
import '../modules/ai/events/contact-events.handler.js';
import '../modules/ai/events/campaign-events.handler.js';

// Email handlers
import '../modules/emails/events/donation-events.handler.js';

// Webhook handlers
import '../modules/webhooks/events/all-events.handler.js';

logger.info('All event handlers registered');
```

**Call in server startup:**

```typescript
// server.ts
import './infrastructure/events/register-handlers.js';
```

---

## 🔄 Job Queue Integration

### Step 1: Create Job Queues

**File:** `infrastructure/jobs/queues.ts`

```typescript
import Bull from 'bull';
import { env } from '../env.js';

const defaultOptions = {
  redis: env.REDIS_URL,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100, // Keep last 100 completed jobs
    removeOnFail: false, // Keep failed jobs for debugging
  },
};

export const queues = {
  // Feature queues
  contacts: new Bull('contacts', defaultOptions),
  donations: new Bull('donations', defaultOptions),
  campaigns: new Bull('campaigns', defaultOptions),

  // Infrastructure queues
  emails: new Bull('emails', defaultOptions),
  ai: new Bull('ai', defaultOptions),
  webhooks: new Bull('webhooks', defaultOptions),
  analytics: new Bull('analytics', defaultOptions),
};
```

### Step 2: Define Job Types

**File:** `modules/contacts/jobs/types.ts`

```typescript
export enum ContactJobType {
  GENERATE_EMBEDDING = 'generate-embedding',
  SEND_WELCOME_EMAIL = 'send-welcome-email',
  UPDATE_ANALYTICS = 'update-analytics',
  ENRICH_DATA = 'enrich-data',
}

export interface GenerateEmbeddingJob {
  contactId: string;
  organizationId: string;
}

export interface SendWelcomeEmailJob {
  contactId: string;
  email: string;
  firstName: string;
}
```

### Step 3: Schedule Jobs from Features

**File:** `modules/contacts/service.ts`

```typescript
import { queues } from '../../infrastructure/jobs/queues.js';
import { ContactJobType } from './jobs/types.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create(data, userId);

    // Schedule background jobs
    await queues.contacts.add(
      ContactJobType.GENERATE_EMBEDDING,
      {
        contactId: contact.id,
        organizationId: orgId,
      },
      {
        priority: 1, // High priority
      }
    );

    await queues.emails.add(
      ContactJobType.SEND_WELCOME_EMAIL,
      {
        contactId: contact.id,
        email: contact.email,
        firstName: contact.first_name,
      },
      {
        delay: 5000, // 5 second delay
        priority: 3, // Lower priority
      }
    );

    // Analytics (low priority, can be delayed)
    await queues.analytics.add(
      ContactJobType.UPDATE_ANALYTICS,
      { organizationId: orgId },
      {
        delay: 60000, // 1 minute delay
        priority: 5,
      }
    );

    return contact;
  }
}
```

### Step 4: Process Jobs

**File:** `modules/contacts/jobs/generate-embedding.worker.ts`

```typescript
import { Job } from 'bull';
import { queues } from '../../../infrastructure/jobs/queues.js';
import { embeddingsService } from '../../../infrastructure/ai/embeddings.js';
import { contactRepository } from '../repositories/contact.repository.js';
import type { GenerateEmbeddingJob } from './types.js';
import { ContactJobType } from './types.js';

/**
 * Generate Contact Embedding Worker
 *
 * Processes jobs to generate AI embeddings for contacts.
 */

queues.contacts.process(
  ContactJobType.GENERATE_EMBEDDING,
  async (job: Job<GenerateEmbeddingJob>) => {
    const { contactId, organizationId } = job.data;

    logger.info({ contactId, jobId: job.id }, 'Generating contact embedding');

    // Get contact
    const contact = await contactRepository.findById(contactId);
    if (!contact) {
      throw new Error(`Contact not found: ${contactId}`);
    }

    // Generate embedding
    const text = `${contact.first_name} ${contact.last_name} ${contact.email}`;
    const embedding = await embeddingsService.embed(text);

    // Store embedding
    await embeddingsService.upsertContactEmbedding(contactId, embedding.embedding);

    logger.info({ contactId, jobId: job.id }, 'Contact embedding generated');

    return { contactId, embeddingDimensions: embedding.embedding.length };
  }
);
```

**File:** `modules/emails/jobs/send-welcome-email.worker.ts`

```typescript
import { Job } from 'bull';
import { queues } from '../../../infrastructure/jobs/queues.js';
import { emailService } from '../../../infrastructure/email/sendgrid.js';
import { ContactJobType } from '../../contacts/jobs/types.js';
import type { SendWelcomeEmailJob } from '../../contacts/jobs/types.js';

queues.emails.process(ContactJobType.SEND_WELCOME_EMAIL, async (job: Job<SendWelcomeEmailJob>) => {
  const { email, firstName } = job.data;

  await emailService.sendTemplate('welcome', email, {
    firstName,
  });

  logger.info({ email, jobId: job.id }, 'Welcome email sent');
});
```

### Step 5: Register Workers

**File:** `infrastructure/jobs/register-workers.ts`

```typescript
/**
 * Register Job Workers
 *
 * Import all job processors.
 */

// Contact workers
import '../../modules/contacts/jobs/generate-embedding.worker.js';

// Email workers
import '../../modules/emails/jobs/send-welcome-email.worker.js';

// AI workers
import '../../modules/ai/jobs/generate-insights.worker.js';

// Analytics workers
import '../../modules/analytics/jobs/refresh-stats.worker.js';

logger.info('All job workers registered');
```

**Call in server startup:**

```typescript
// server.ts
import './infrastructure/jobs/register-workers.js';
```

### Step 6: Monitor Jobs

**File:** `infrastructure/jobs/monitoring.ts`

```typescript
import { queues } from './queues.js';

// Monitor job queues
Object.entries(queues).forEach(([name, queue]) => {
  queue.on('completed', (job) => {
    logger.info({ queueName: name, jobId: job.id }, 'Job completed');
  });

  queue.on('failed', (job, err) => {
    logger.error({ queueName: name, jobId: job.id, error: err }, 'Job failed');
  });

  queue.on('stalled', (job) => {
    logger.warn({ queueName: name, jobId: job.id }, 'Job stalled');
  });
});
```

---

## 💾 Cache Integration

### Already Implemented ✅

```typescript
// modules/contacts/service.ts
import { cache } from '../../infrastructure/cache/redis.js';

export class ContactService {
  async listContacts(orgId: string, filters: ContactFiltersDto) {
    const cacheKey = `contacts:list:${orgId}:${JSON.stringify(filters)}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(orgId, filters),
      300 // 5 minutes TTL
    );
  }
}
```

---

## 🤖 AI Integration

### Already Shown ✅

```typescript
// infrastructure/ai/agent-tools.ts
import { contactService } from '../../modules/contacts/service.js';

export async function executeToolCall(toolName, parameters, context) {
  switch (toolName) {
    case 'search_contacts':
      return contactService.searchContacts(context.organizationId, parameters.query);
    // ...
  }
}
```

---

## 📧 Email Integration

**File:** `modules/contacts/service.ts`

```typescript
import { emailService } from '../../infrastructure/email/sendgrid.js';
import { EmailTemplate } from '../../infrastructure/email/sendgrid.js';

export class ContactService {
  async createContact(orgId: string, data: CreateContactDto, userId: string) {
    const contact = await this.repository.create(data, userId);

    // Send welcome email (sync)
    await emailService.sendTemplate(EmailTemplate.WELCOME, contact.email, {
      firstName: contact.first_name,
      organizationName: 'DonorLens',
    });

    return contact;
  }
}
```

---

## 🌐 WebSocket Integration

**File:** `modules/donations/service.ts`

```typescript
import { websocketService } from '../../infrastructure/websocket/service.js';

export class DonationService {
  async createDonation(orgId: string, data: CreateDonationDto) {
    const donation = await this.repository.create(data);

    // Notify clients via WebSocket
    websocketService.broadcast(`org:${orgId}`, {
      type: 'donation.created',
      data: {
        donationId: donation.id,
        amount: donation.amount,
        contactId: donation.contact_id,
        timestamp: new Date(),
      },
    });

    return donation;
  }
}
```

---

## 📊 Complete Integration Example

**Contacts Module** with all infrastructure:

```typescript
// modules/contacts/service.ts
import { ContactRepository, contactRepository } from './repositories/contact.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { emailService, EmailTemplate } from '../../infrastructure/email/sendgrid.js';
import { auditLog } from '../../infrastructure/audit/service.js';
import { metrics } from '../../infrastructure/observability/metrics.js';
import { NotFoundError, ConflictError } from '../../infrastructure/errors/index.js';

export class ContactService {
  constructor(private readonly repository: ContactRepository = contactRepository) {}

  async createContact(
    organizationId: string,
    data: CreateContactDto,
    userId: string,
    request: FastifyRequest
  ): Promise<Contact> {
    // Check for duplicate
    const existing = await this.repository.findByEmail(organizationId, data.email);
    if (existing) {
      throw new ConflictError('Contact with this email already exists');
    }

    // Create contact
    const contact = await this.repository.create(
      { ...data, organization_id: organizationId },
      userId
    );

    // 1. Publish domain event
    await eventBus.publish(DomainEvents.CONTACT_CREATED, {
      contactId: contact.id,
      organizationId,
      email: contact.email,
      createdBy: userId,
      timestamp: new Date(),
    });

    // 2. Schedule background jobs
    await queues.ai.add('generate-embedding', {
      contactId: contact.id,
      organizationId,
    });

    await queues.emails.add(
      'send-welcome-email',
      {
        contactId: contact.id,
        email: contact.email,
        firstName: contact.first_name,
      },
      { delay: 5000 }
    );

    // 3. Audit log
    await auditLog.log({
      organizationId,
      userId,
      action: 'create',
      resourceType: 'contact',
      resourceId: contact.id,
      changes: { after: contact },
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    // 4. Metrics
    metrics.contactsCreated.inc({ organization_id: organizationId });

    // 5. Invalidate cache
    await this.invalidateListCache(organizationId);

    return contact;
  }

  private async invalidateListCache(organizationId: string) {
    await cache.deletePattern(`contacts:list:${organizationId}:*`);
  }
}
```

---

## 🗂️ File Organization

### Complete module structure:

```
src/modules/contacts/
├── index.ts                          # Public exports
├── routes.ts                         # HTTP routes
├── service.ts                        # Business logic (uses all infrastructure)
├── validation.ts                     # Zod schemas
├── types.ts                          # TypeScript types
├── repositories/
│   └── contact.repository.ts         # Data access
├── jobs/
│   ├── types.ts                      # Job type definitions
│   ├── generate-embedding.worker.ts  # Job processor
│   └── enrich-data.worker.ts         # Job processor
└── events/
    └── handlers.ts                   # Event subscriptions (optional, can be in other modules)
```

---

## 🚀 Server Startup Sequence

**File:** `server.ts`

```typescript
import Fastify from 'fastify';

// 1. Load environment
import { env } from './infrastructure/env.js';

// 2. Initialize infrastructure
import { cache } from './infrastructure/cache/redis.js';
import { eventBus } from './infrastructure/events/bus.js';
import { queues } from './infrastructure/jobs/queues.js';

// 3. Register event handlers (subscribe to events)
import './infrastructure/events/register-handlers.js';

// 4. Register job workers (process background jobs)
import './infrastructure/jobs/register-workers.js';

// 5. Initialize Fastify
const server = Fastify({ logger: false });

// 6. Register middleware
await server.register(cors);
await server.register(helmet);
await server.register(rateLimit);

// 7. Register routes
import { contactRoutes } from './modules/contacts/routes.js';
import { donationRoutes } from './modules/donations/routes.js';
import { campaignRoutes } from './modules/campaigns/routes.js';

await server.register(contactRoutes);
await server.register(donationRoutes);
await server.register(campaignRoutes);

// 8. Start server
await server.listen({ port: Number(env.PORT), host: '0.0.0.0' });
logger.info(`Server running on port ${env.PORT}`);
```

---

## ✅ Checklist

When adding infrastructure to a feature:

### Events

- [ ] Define domain events in `domain-events.ts`
- [ ] Publish events from service methods
- [ ] Create event handlers in subscribing modules
- [ ] Register handlers in `register-handlers.ts`

### Jobs

- [ ] Define job types in `jobs/types.ts`
- [ ] Schedule jobs from service methods
- [ ] Create worker files in `jobs/*.worker.ts`
- [ ] Register workers in `register-workers.ts`

### Cache

- [ ] Use `cache.getOrSet()` for expensive reads
- [ ] Invalidate cache on writes
- [ ] Set appropriate TTL values

### AI

- [ ] Connect service methods to agent tools
- [ ] Update `executeToolCall()` in `agent-tools.ts`

### Email

- [ ] Call `emailService.sendTemplate()` from services
- [ ] Use background jobs for non-critical emails

### Audit Log

- [ ] Log all write operations (create, update, delete)
- [ ] Include before/after state for updates

### Metrics

- [ ] Increment counters for important actions
- [ ] Track duration for slow operations

---

**Infrastructure is now fully integrated with features.** 🚀

Every feature can emit events, schedule jobs, use caching, send emails, and integrate with AI - all through clean, standardized interfaces.
