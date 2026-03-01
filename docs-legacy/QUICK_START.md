# 🚀 Quick Start - Enterprise CRM

## 1. Install Dependencies

```bash
pnpm install
```

## 2. Set Up Environment

Create `.env` file in `apps/api/`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/dl_crm
NODE_ENV=development
PORT=3001
JWT_SECRET=your-secret-key-change-in-production
```

## 3. Set Up Database

```bash
# Run migrations (creates all tables)
pnpm --filter @dl/api-server db:migrate

# Seed development data
pnpm --filter @dl/api-server db:seed
```

## 4. Start Development

```bash
# Start everything
pnpm dev

# Or start individually:
pnpm --filter @dl/api-server dev     # Backend (port 3001)
pnpm --filter @dl/web dev            # Main app (port 3000)
pnpm --filter @dl/donor-portal dev   # Donor portal (port 3002)
pnpm --filter @dl/admin-panel dev    # Admin panel (port 3003)
```

## 5. Verify It Works

```bash
# Check API health
curl http://localhost:3001/health

# Check database stats
curl http://localhost:3001/stats
```

Expected response:

```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "database": {
    "healthy": true,
    "latency": "5ms"
  }
}
```

## 6. Start Building

### Example: Create a Donation API Route

Create `apps/api/src/modules/donations/routes.ts`:

```typescript
import { FastifyInstance } from 'fastify';
import { donationRepository } from './repositories/donation.repository.js';
import { createDonationSchema } from '@dl/shared/schemas';

export async function donationRoutes(server: FastifyInstance) {
  // List donations
  server.get('/donations', async (request, reply) => {
    const { organization_id } = request.user; // From auth middleware
    const { page = 1, limit = 20 } = request.query;

    const result = await donationRepository.findPaginated(organization_id, {
      page,
      limit,
    });

    return result;
  });

  // Get single donation
  server.get('/donations/:id', async (request, reply) => {
    const { id } = request.params;
    const donation = await donationRepository.findById(id);

    if (!donation) {
      return reply.status(404).send({ error: 'Donation not found' });
    }

    return donation;
  });

  // Create donation
  server.post('/donations', async (request, reply) => {
    const { organization_id, user_id } = request.user;

    // Validate input
    const validated = createDonationSchema.parse({
      ...request.body,
      organization_id,
    });

    // Create with audit trail
    const donation = await donationRepository.create(validated, user_id);

    return reply.status(201).send(donation);
  });

  // Get stats
  server.get('/donations/stats', async (request, reply) => {
    const { organization_id } = request.user;
    const stats = await donationRepository.getStats(organization_id);
    return stats;
  });
}
```

Register routes in `server.ts`:

```typescript
import { donationRoutes } from './modules/donations/routes.js';

// After other plugins
await server.register(donationRoutes, { prefix: '/api' });
```

## 7. Next Steps

1. **Add Authentication** - Implement JWT or session-based auth
2. **Build API Routes** - Donations, Contacts, Campaigns
3. **Connect Frontend** - Use `@dl/api` package for type-safe API calls
4. **Add Stripe** - Payment processing
5. **Set Up Webhooks** - Event notifications

## 📚 Documentation

- **Enterprise Upgrade Details**: `ENTERPRISE_UPGRADE.md`
- **API Documentation**: `apps/api/README.md`
- **Main README**: `README.md`

## 🆘 Troubleshooting

### Database Connection Error

```bash
# Check PostgreSQL is running
psql $DATABASE_URL

# Or start with Docker:
docker run --name dl-postgres -e POSTGRES_PASSWORD=password -p 5432:5432 -d postgres
```

### Migration Errors

```bash
# Reset database (WARNING: Deletes all data)
pnpm --filter @dl/api-server db:reset

# Then run migrations again
pnpm --filter @dl/api-server db:migrate
```

### TypeScript Errors

```bash
# Rebuild all packages
pnpm build

# Or rebuild specific package
pnpm --filter @dl/shared build
```

## 🎉 You're Ready!

Your enterprise CRM is now set up with:

- ✅ Type-safe database layer
- ✅ Repository pattern
- ✅ Audit logs
- ✅ Soft deletes
- ✅ Full-text search
- ✅ Pagination
- ✅ Statistics & analytics

Start building your API routes and watch it all come together! 🚀
