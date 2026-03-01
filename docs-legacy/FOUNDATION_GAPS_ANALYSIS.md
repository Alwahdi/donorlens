# 🔍 Foundation Gaps Analysis

**What's Missing Before Feature Development**

---

## ✅ What We HAVE (Phase 1 Complete)

### Enterprise Features

- ✅ Feature Flags (service + middleware + migration)
- ✅ Audit Logging (service + middleware + migration)
- ✅ Idempotency Keys (service + middleware + migration)
- ✅ Enhanced Rate Limiting (per-org, tiered)
- ✅ PII Encryption (AES-256-GCM)

### Core Infrastructure

- ✅ Database (PostgreSQL + Kysely + pgvector)
- ✅ Auth (JWT + RBAC + MFA + Sessions)
- ✅ Cache (Redis with fallback)
- ✅ Email (SendGrid)
- ✅ Logging (Pino)
- ✅ Error Handling (Domain errors)
- ✅ HTTP Helpers (Response, CORS, CSRF)

### AI Foundation

- ✅ Anthropic integration (complete, stream, tools)
- ✅ OpenAI embeddings
- ✅ Vector database (pgvector tables)
- ✅ AI conversations table
- ✅ AI usage tracking table
- ✅ WebSocket streaming

---

## ❌ What's MISSING (Critical Gaps)

### 1. **Job Queue System** 🔴 CRITICAL

**Why:** Background processing for embeddings, insights, emails, reports

**Missing:**

- No Bull/BullMQ setup
- No job workers
- No job queues defined
- No retry logic
- No job monitoring

**Needed:**

```typescript
// infrastructure/jobs/
├── queues.ts          // Queue definitions
├── workers/           // Job processors
│   ├── generate-embedding.worker.ts
│   ├── compute-insights.worker.ts
│   └── send-email.worker.ts
├── producers.ts       // Job scheduling
└── monitoring.ts      // Job health
```

### 2. **Event Bus** 🔴 CRITICAL

**Why:** Domain events for cross-module communication

**Missing:**

- No event bus implementation
- No event definitions
- No event handlers
- No pub/sub system

**Needed:**

```typescript
// infrastructure/events/
├── bus.ts                  // Event bus singleton
├── domain-events.ts        // Event definitions
├── handlers/               // Event subscribers
└── middleware.ts           // Event logging
```

### 3. **AI Cost Controls** 🟡 IMPORTANT

**Why:** Prevent runaway AI costs

**Missing:**

- No spending limits per org
- No budget alerts
- No auto-throttling
- No cost prediction

**Needed:**

```typescript
// infrastructure/ai/cost-control.ts
- checkBudget(orgId) → allow/deny
- getRemainingBudget(orgId)
- alertOnThreshold(orgId, percentage)
- getProjectedCost(operation)
```

### 4. **Circuit Breakers** 🟡 IMPORTANT

**Why:** Resilience for external API calls (Anthropic, OpenAI, Stripe)

**Missing:**

- No circuit breaker pattern
- No fallback mechanisms
- No health checks for external services

**Needed:**

```typescript
// infrastructure/resilience/circuit-breaker.ts
class CircuitBreaker {
  execute(fn, fallback);
  getState(); // open/closed/half-open
  onFailure();
  onSuccess();
}
```

### 5. **Metrics & Monitoring** 🟡 IMPORTANT

**Why:** Observability, alerting, capacity planning

**Missing:**

- No Prometheus metrics
- No custom metrics
- No dashboards
- No alerting rules

**Needed:**

```typescript
// infrastructure/observability/metrics.ts
-httpRequestDuration - aiRequestDuration - cacheHitRate - jobProcessingTime - errorRate;
```

### 6. **Health Checks** 🟡 IMPORTANT

**Why:** Load balancer integration, monitoring

**Missing:**

- No /health/ready endpoint
- No /health/live endpoint
- No per-service checks

**Needed:**

```typescript
// infrastructure/health/
├── checks.ts          // Health check registry
└── endpoints.ts       // /health routes
```

### 7. **AI Routes** 🔴 CRITICAL

**Why:** Can't use AI features without endpoints

**Missing:**

- No `/api/ai/chat` endpoint
- No `/api/ai/stream` endpoint
- No `/api/ai/insights/:id` endpoint
- No `/api/search/semantic` endpoint

**Needed:**

```typescript
// modules/ai/routes.ts
POST   /api/ai/chat              // Chat with agent
POST   /api/ai/stream            // Streaming chat
POST   /api/ai/insights/:id      // Generate insights
GET    /api/ai/conversations     // List conversations
POST   /api/search/semantic      // Vector search
```

### 8. **Embeddings Auto-Generation** 🔴 CRITICAL

**Why:** Semantic search won't work without embeddings

**Missing:**

- No hooks on contact/campaign create
- No background jobs for batch embedding
- No re-embedding on updates
- No similarity search implementation

**Needed:**

```typescript
// infrastructure/ai/embeddings-hooks.ts
- onContactCreated → queue embedding job
- onContactUpdated → queue re-embedding
- batchGenerateEmbeddings(entityType, ids[])

// modules/search/semantic-search.ts
- findSimilarContacts(query, limit)
- findSimilarCampaigns(query, limit)
```

### 9. **Background Workers** 🔴 CRITICAL

**Why:** Async processing for expensive operations

**Missing:**

- No worker processes
- No job handlers
- No scheduled jobs

**Needed:**

```typescript
// infrastructure/jobs/workers/
├── generate-embedding.worker.ts    // Create embeddings
├── compute-insights.worker.ts      // AI insights
├── send-digest.worker.ts           // Email digests
├── refresh-segments.worker.ts      // Smart segments
└── cleanup-old-data.worker.ts      // Data retention
```

### 10. **AI Tool Implementations** 🔴 CRITICAL

**Why:** Agent tools are defined but not connected

**Missing:**
All 8 tools return "Not implemented yet":

- search_contacts
- get_contact_details
- create_contact
- get_donation_stats
- search_campaigns
- get_donor_insights
- segment_contacts
- draft_personalized_email

**Needed:**

```typescript
// infrastructure/ai/agent-tools.ts
export async function executeToolCall(toolName, params, context) {
  switch (toolName) {
    case 'search_contacts':
      return contactService.search(context.orgId, params.query);
    case 'get_contact_details':
      return contactService.getWithStats(context.orgId, params.contactId);
    // ... implement all 8 tools
  }
}
```

### 11. **Prompt Injection Protection** 🟡 IMPORTANT

**Why:** Security for AI inputs

**Missing:**

- No input sanitization for AI
- No prompt validation
- No output filtering

**Needed:**

```typescript
// infrastructure/ai/security.ts
-sanitizePrompt(input) - detectInjection(input) - filterOutput(response);
```

### 12. **Testing Infrastructure** 🟡 IMPORTANT

**Why:** Can't ship without tests

**Missing:**

- No AI feature tests
- No integration tests for new features
- No load tests

**Needed:**

```typescript
// __tests__/
├── ai/
│   ├── agent-tools.test.ts
│   ├── embeddings.test.ts
│   └── chat.test.ts
├── feature-flags/
│   └── service.test.ts
└── audit/
    └── service.test.ts
```

---

## 📊 Priority Matrix

### P0 - Must Have Before Features (Week 1)

1. 🔴 **Job Queue System** - Can't do background processing without it
2. 🔴 **Event Bus** - Needed for cross-module communication
3. 🔴 **AI Routes** - Can't use AI without endpoints
4. 🔴 **AI Tool Implementations** - Agent is useless without working tools
5. 🔴 **Embeddings Auto-Generation** - Search won't work

### P1 - Should Have (Week 2)

6. 🟡 **AI Cost Controls** - Important for production
7. 🟡 **Circuit Breakers** - Important for resilience
8. 🟡 **Metrics** - Important for monitoring
9. 🟡 **Health Checks** - Important for ops

### P2 - Nice to Have (Week 3+)

10. 🟢 **Prompt Injection Protection** - Good security practice
11. 🟢 **Testing Infrastructure** - Important but can build alongside features

---

## 🎯 What to Build Next

### Option A: Minimum Viable Foundation (3-4 days)

Build P0 items only:

1. Job queue (Bull + Redis)
2. Event bus (simple pub/sub)
3. AI chat routes
4. Connect AI tools to repositories
5. Embeddings hooks

**Result:** Can start building features immediately

### Option B: Production-Ready Foundation (1-2 weeks)

Build P0 + P1:

- Everything from Option A
- Cost controls
- Circuit breakers
- Metrics
- Health checks

**Result:** Production-ready from day 1

### Option C: Enterprise Foundation (2-3 weeks)

Build P0 + P1 + P2:

- Everything from Option B
- Security hardening
- Comprehensive testing
- Documentation

**Result:** Enterprise-grade from day 1

---

## 🤔 My Recommendation

**Build Option A (P0 only)** because:

1. ✅ You can start building features in 3-4 days
2. ✅ P1/P2 can be added while building features
3. ✅ Iterative is better than big-bang
4. ✅ You'll learn what you actually need

**Build P0 in this order:**

1. Job Queue (1 day) - Foundation for everything async
2. Event Bus (0.5 day) - Glue for modules
3. Embeddings Hooks (0.5 day) - Uses job queue
4. AI Routes (1 day) - Chat endpoint + streaming
5. Connect AI Tools (1 day) - Wire to services

**Total: 4 days → Feature-ready foundation**

---

## 📋 Current Status

| Component          | Status     | Priority |
| ------------------ | ---------- | -------- |
| Feature Flags      | ✅ Done    | -        |
| Audit Logging      | ✅ Done    | -        |
| Idempotency        | ✅ Done    | -        |
| Rate Limiting      | ✅ Done    | -        |
| Encryption         | ✅ Done    | -        |
| Job Queue          | ❌ Missing | P0       |
| Event Bus          | ❌ Missing | P0       |
| AI Routes          | ❌ Missing | P0       |
| AI Tools Connected | ❌ Missing | P0       |
| Embeddings Hooks   | ❌ Missing | P0       |
| Cost Controls      | ❌ Missing | P1       |
| Circuit Breakers   | ❌ Missing | P1       |
| Metrics            | ❌ Missing | P1       |
| Health Checks      | ❌ Missing | P1       |

---

## ✅ Decision Time

**Do you want me to build:**

**Option A: P0 Only (Minimum Viable - 4 days)**

- Job queue, events, AI routes, tool connections, embeddings

**Option B: P0 + P1 (Production-Ready - 1-2 weeks)**

- Everything from A + cost controls, circuit breakers, metrics

**Option C: P0 + P1 + P2 (Enterprise - 2-3 weeks)**

- Everything from B + security hardening, testing

**Or just tell me which specific pieces to build?**
