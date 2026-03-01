---
sidebar_position: 1
---

# Architecture Overview

DonationLink is built as a modern, scalable monorepo using Turborepo.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend Apps                         │
├─────────────┬─────────────┬─────────────┬──────────────────┤
│    Web      │    Admin    │    Donor    │   Mobile Web     │
│  (Next.js)  │  (Next.js)  │  (Next.js)  │    (PWA)         │
└──────┬──────┴──────┬──────┴──────┬──────┴────────┬───────┘
       │              │              │                │
       └──────────────┴──────────────┴────────────────┘
                              │
                     ┌────────▼────────┐
                     │   API Gateway   │
                     │  (Fastify)      │
                     └────────┬────────┘
                              │
       ┌──────────────────────┼──────────────────────┐
       │                      │                      │
┌──────▼──────┐      ┌────────▼────────┐    ┌──────▼──────┐
│  Database   │      │   External      │    │   Caching   │
│ (Postgres) │      │   Services      │    │   (Redis)   │
└─────────────┘      └─────────────────┘    └─────────────┘
```

## Technology Stack

### Backend
- **Runtime**: Node.js 20+
- **Framework**: Fastify
- **Database**: PostgreSQL with Kysely ORM
- **Caching**: Redis
- **Authentication**: JWT with Supabase

### Frontend
- **Framework**: Next.js 14 (App Router)
- **UI Library**: React 18
- **Styling**: Tailwind CSS
- **State**: React Query + Zustand
- **Forms**: React Hook Form + Zod

### Infrastructure
- **Monorepo**: Turborepo
- **Package Manager**: pnpm
- **Database**: PostgreSQL 15
- **ORM**: Kysely
- **Migration**: Atlas

## Key Design Patterns

### 1. Service Layer Pattern

All business logic is encapsulated in service modules:

```typescript
// services/donation-service.ts
export class DonationService {
  async createDonation(dto: CreateDonationDto): Promise<Donation> {
    // Business logic here
  }
}
```

### 2. Repository Pattern

Database access is abstracted through repositories:

```typescript
// repositories/donation-repository.ts
export const donationRepository = {
  findById: (id: string) => db.selectFrom('donations').where('id', '=', id).executeTakeFirst(),
};
```

### 3. Event-Driven Architecture

Domain events are used for cross-module communication:

```typescript
// Events are emitted when important actions occur
eventBus.emit('donation.created', { donationId, amount, donorId });
```

## Security

- JWT-based authentication
- Role-based access control (RBAC)
- CSRF protection
- Rate limiting
- Input validation with Zod

## API Design

All API endpoints follow RESTful conventions:

```
GET    /api/{resource}          - List resources
POST   /api/{resource}          - Create resource
GET    /api/{resource}/:id      - Get single resource
PATCH  /api/{resource}/:id      - Update resource
DELETE /api/{resource}/:id      - Delete resource
```
