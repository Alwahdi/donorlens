---
sidebar_position: 2
---

# System Design

## Request Flow

```
User Action → Next.js Page → API Call → Fastify Server
                                        ↓
                              Validation (Zod)
                                        ↓
                              Authentication (JWT)
                                        ↓
                              Authorization (RBAC)
                                        ↓
                              Business Logic (Service)
                                        ↓
                              Database (Kysely)
                                        ↓
                              Event Bus (optional)
                                        ↓
                              Response → UI Update
```

## Module Architecture

Each domain module follows the same structure:

```
modules/{domain}/
├── routes.ts          # API route handlers
├── service.ts         # Business logic
├── validation.ts      # Input validation schemas
├── repositories/     # Data access
│   └── {domain}.repository.ts
├── __tests__/        # Unit tests
└── types.ts          # Domain types
```

## Data Flow

### Reading Data

1. Client calls API endpoint
2. Fastify validates JWT
3. Service layer executes query
4. Repository fetches from database
5. Response serialized and returned

### Writing Data

1. Client POSTs data to API
2. Zod validates input
3. JWT authenticated
4. RBAC checks permissions
5. Service creates record
6. Repository inserts to database
7. Domain event emitted
8. Response returned

## Caching Strategy

- **Redis** for session data and rate limiting
- **HTTP Cache** for public campaign data
- **React Query** for client-side caching
