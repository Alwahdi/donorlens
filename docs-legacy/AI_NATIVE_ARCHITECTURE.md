# 🤖 AI-Native CRM Architecture

## Overview

DonorLens is an **agentic AI-native CRM** with 3 apps and AI at the core of every feature.

---

## 🏗️ Architecture: 3 Apps + Shared Backend

```
┌─────────────────────────────────────────────────────────────────┐
│                        BACKEND API                               │
│                  (apps/api - Fastify)                            │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  AI Infrastructure                                        │  │
│  │  - Claude 3.5 Sonnet (agentic workflows)                │  │
│  │  - OpenAI Embeddings (semantic search)                   │  │
│  │  - pgvector (vector database)                            │  │
│  │  - Conversation management                               │  │
│  │  - Tool calling (8 CRM tools)                            │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                   │
│  Traditional Infrastructure:                                      │
│  - Auth, RBAC, Multi-tenancy                                     │
│  - PostgreSQL, Redis, Kysely                                     │
│  - Email, Logging, Caching                                       │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │ REST API + WebSocket
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│   ADMIN APP      │  │    ORG APP       │  │   DONOR APP      │
│  (apps/admin)    │  │  (apps/org-web)  │  │  (apps/donor)    │
│                  │  │                  │  │                  │
│ Super Admin      │  │ Nonprofit Staff  │  │ Public Donors    │
│ Manage Orgs      │  │ AI Assistant     │  │ Donation Page    │
│ Platform Stats   │  │ Contact Mgmt     │  │ AI Chat Support  │
│ AI Usage         │  │ Campaign Mgmt    │  │ Personalized     │
│                  │  │ Donor Insights   │  │ Giving Portal    │
└──────────────────┘  └──────────────────┘  └──────────────────┘
```

---

## 🎯 AI-Native Features to Build

### 1. **AI Assistant (Org App)**

- Natural language queries: "Show me donors who gave >$1000 last year"
- Auto-generate campaign copy
- Personalized email drafting
- Smart contact segmentation
- Donation prediction & recommendations

### 2. **Donor Intelligence**

- Engagement scoring (AI-powered)
- Churn risk prediction
- Next donation amount/time prediction
- Similar donor matching
- Lifetime value forecasting

### 3. **Smart Automation**

- Auto-tag contacts based on behavior
- Suggested follow-up actions
- Campaign optimization recommendations
- A/B test analysis & suggestions
- Anomaly detection (unusual donations)

### 4. **Semantic Search**

- Vector-based contact search
- Find similar campaigns
- Content recommendations
- Tag suggestions

### 5. **AI Chatbot (Donor App)**

- Answer donation questions
- Personalized giving suggestions
- Impact reports
- Recurring donation management

---

## 📦 Required Packages (Install Now)

```bash
cd apps/api

# AI/LLM
pnpm add @anthropic-ai/sdk openai

# Vector Database (pgvector already enabled in PostgreSQL)
# No package needed - native PostgreSQL extension

# WebSocket
pnpm add @fastify/websocket ws

# Types
pnpm add -D @types/ws
```

---

## 🔧 Infrastructure Already Built

✅ **AI Layer:**

- `src/infrastructure/ai/providers/anthropic.ts` - Claude integration
- `src/infrastructure/ai/embeddings.ts` - Vector embeddings (OpenAI)
- `src/infrastructure/ai/agent-tools.ts` - 8 CRM tools for Claude
- `src/infrastructure/ai/conversations.ts` - Chat history
- Migration: `005_ai_native_features.sql` - AI tables

✅ **Foundation:**

- Multi-tenant auth with RBAC
- Redis caching
- Email service
- Logging & observability
- Rate limiting & security

---

## 🚀 What to Build Next

### Phase 1: Core AI Features (Week 1)

1. **AI Assistant Routes** (`apps/api/src/modules/ai/`)
   - POST `/api/ai/chat` - Send message, get AI response
   - POST `/api/ai/chat/stream` - Streaming AI responses
   - GET `/api/ai/conversations` - List conversations
   - GET `/api/ai/conversations/:id/messages` - Get history

2. **Implement Tool Handlers** (`agent-tools.ts`)
   - search_contacts → ContactRepository
   - get_donation_stats → DonationRepository
   - segment_contacts → SegmentationService
   - draft_personalized_email → EmailService + AI

3. **WebSocket Streaming**
   - Real-time AI responses
   - Progress updates
   - Tool execution feedback

### Phase 2: Smart Features (Week 2)

4. **Donor Insights Service**
   - Calculate engagement scores
   - Predict next donation
   - Find similar donors (vector search)
   - Generate AI insights (cached)

5. **Smart Segmentation**
   - Natural language → SQL criteria
   - AI-suggested segments
   - Auto-update segment membership

6. **Email Personalization**
   - AI-generated email drafts
   - Personalization based on donor history
   - A/B test suggestions

### Phase 3: Advanced AI (Week 3)

7. **Campaign Optimization**
   - Goal recommendations
   - Content suggestions
   - Timing optimization
   - Target audience identification

8. **Anomaly Detection**
   - Unusual donation patterns
   - Potential fraud detection
   - Churn risk alerts

9. **Natural Language Queries**
   - "Show me lapsed donors from last year"
   - Convert to SQL/filters
   - Execute and return results

---

## 🏢 3-App Architecture Details

### **Admin App** (apps/admin)

**Purpose:** Platform management
**Users:** DonorLens employees
**Features:**

- Manage all organizations
- View platform-wide stats
- AI usage & cost tracking
- User management
- Feature flags

**Auth:** Separate admin auth (not org-based)
**Role:** `platform_admin`, `platform_viewer`

### **Org App** (apps/org-web)

**Purpose:** Nonprofit staff CRM
**Users:** Nonprofit employees/volunteers
**Features:**

- **AI Assistant** (primary interface)
- Contact management
- Campaign creation
- Donation tracking
- Email campaigns
- Analytics & reports
- Smart segmentation

**Auth:** Organization-based with roles (owner, admin, member, viewer)
**Key Differentiator:** AI-first UX

### **Donor App** (apps/donor)

**Purpose:** Public-facing donor portal
**Users:** Donors (public)
**Features:**

- Campaign pages (public)
- Donation forms
- Recurring giving management
- Donation history
- Impact reports
- **AI Chatbot** for support
- Personalized giving suggestions

**Auth:** Optional (guest checkout) or donor login
**Branding:** White-label per organization

---

## 🎨 AI UX Patterns

### **Chat-First Interface (Org App)**

```
┌─────────────────────────────────────────────────┐
│  AI Assistant                           [New +] │
├─────────────────────────────────────────────────┤
│                                                 │
│  You: Show me top 10 donors this month         │
│                                                 │
│  Assistant: Here are your top 10 donors...     │
│  [Table with donor data]                       │
│  [Generate Email] [View Details] [Segment]     │
│                                                 │
│  You: Draft a thank you email for Sarah        │
│                                                 │
│  Assistant: [Drafting email with context...]   │
│  [Email preview with personalization]          │
│  [Edit] [Send] [Save as Template]              │
│                                                 │
└─────────────────────────────────────────────────┘
```

### **Streaming Responses**

- Show "thinking..." indicator
- Stream text token-by-token
- Show tool calls in real-time
- Animate charts/tables as they load

### **Contextual AI**

- Sidebar AI assistant on every page
- Auto-suggest actions based on page context
- Proactive insights ("Sarah hasn't donated in 90 days")

---

## 💾 Database Schema (AI-Specific)

```sql
-- Conversations (chat history)
ai_conversations
- id, organization_id, user_id, title, context, created_at, updated_at

-- Messages (chat messages)
ai_messages
- id, conversation_id, role, content, metadata, tokens_used, created_at

-- Embeddings (vector search)
contact_embeddings
- contact_id, embedding (vector 1536), content_hash, updated_at

campaign_embeddings
- campaign_id, embedding (vector 1536), content_hash, updated_at

-- AI Insights (cached predictions)
ai_insights
- id, organization_id, entity_type, entity_id, insight_type,
  insight_data (jsonb), confidence_score, expires_at, created_at

-- Usage Tracking (cost management)
ai_usage
- id, organization_id, user_id, operation_type, model,
  tokens_input, tokens_output, tokens_total, cost_usd, created_at

-- Smart Segments
smart_segments
- id, organization_id, name, description, criteria (jsonb),
  ai_generated, contact_count, last_computed_at, created_at

segment_memberships
- segment_id, contact_id, added_at
```

---

## 🔐 Multi-App Authentication

### **Shared JWT Strategy**

```typescript
// Token payload
{
  sub: userId,
  email: 'user@example.com',
  organizationId: 'org-123',  // null for admin app
  role: 'owner',              // org role or 'platform_admin'
  app: 'org' | 'admin' | 'donor',
  iat: 1234567890,
  exp: 1234567890
}
```

### **App-Specific Middleware**

```typescript
// Org app
app.addHook('onRequest', [
  requireAuth(),
  requireTenantContext(),
  requireRole(['owner', 'admin', 'member']),
]);

// Admin app
app.addHook('onRequest', [requireAuth(), requireRole('platform_admin')]);

// Donor app (optional auth)
app.addHook('onRequest', optionalAuth());
```

---

## 📊 AI Cost Management

### **Token Tracking**

Every AI call logged to `ai_usage` table:

- Organization-level budgets
- Alert when approaching limits
- Usage dashboards in Admin app
- Cost per feature breakdown

### **Caching Strategy**

1. **Conversation History:** Redis (5 min)
2. **AI Insights:** Database (expires_at field)
3. **Embeddings:** Regenerate only on content change (content_hash)
4. **Common Queries:** Redis (1 hour)

---

## 🎯 Success Metrics

### **AI Effectiveness**

- % of queries resolved by AI (vs manual search)
- Time saved per task
- User satisfaction ratings
- Tool call success rate

### **Engagement**

- Daily active AI users
- Messages per conversation
- AI-suggested actions taken
- Feature adoption by AI vs manual

### **Performance**

- Response time (< 2s for non-streaming)
- Streaming latency (< 500ms first token)
- Tool execution time
- Cache hit rate

---

## 🚦 Next Steps

1. **Install AI packages** (see above)
2. **Run migration 005** (AI tables + pgvector)
3. **Get API keys:**
   - Anthropic (Claude)
   - OpenAI (embeddings)
4. **Build first AI route:** `/api/ai/chat`
5. **Implement tool handlers** (connect to repositories)
6. **Add WebSocket streaming**
7. **Build Org App AI Assistant UI**

---

**You now have the foundation for a truly AI-native CRM.** 🚀
