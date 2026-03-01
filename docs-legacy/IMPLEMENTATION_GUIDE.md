# 🔧 Implementation Guide: Complete Feature Wiring

**Example:** Contacts Module (End-to-End)

This guide shows **exactly** how to wire up a complete feature from database to API.

---

## 📋 Implementation Checklist

Complete these steps in order:

- [ ] 1. Create database migration
- [ ] 2. Add shared types
- [ ] 3. Update Kysely schema
- [ ] 4. Generate feature module
- [ ] 5. Implement repository custom methods
- [ ] 6. Implement service business logic
- [ ] 7. Add validation schemas
- [ ] 8. Wire up routes
- [ ] 9. Add RBAC permissions
- [ ] 10. Register routes in server
- [ ] 11. Connect to AI tools
- [ ] 12. Test end-to-end

---

## Step 1: Create Database Migration

**File:** `apps/api/src/infrastructure/database/migrations/006_create_contacts_table.sql`

```sql
-- Create contacts table
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Contact info
  email VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(50),

  -- Address
  address_line1 VARCHAR(255),
  address_line2 VARCHAR(255),
  city VARCHAR(100),
  state VARCHAR(50),
  postal_code VARCHAR(20),
  country VARCHAR(2) DEFAULT 'US',

  -- Metadata
  tags TEXT[] DEFAULT '{}',
  custom_fields JSONB DEFAULT '{}',

  -- Audit fields
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id)
);

-- Indexes
CREATE INDEX idx_contacts_org_id ON contacts(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_contacts_email ON contacts(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_contacts_deleted_at ON contacts(deleted_at);
CREATE INDEX idx_contacts_tags ON contacts USING GIN(tags);

-- Full-text search index
CREATE INDEX idx_contacts_search ON contacts USING gin(
  to_tsvector('english',
    coalesce(first_name, '') || ' ' ||
    coalesce(last_name, '') || ' ' ||
    coalesce(email, '')
  )
) WHERE deleted_at IS NULL;

-- Unique constraint: email per organization
CREATE UNIQUE INDEX idx_contacts_org_email_unique
  ON contacts(organization_id, email)
  WHERE deleted_at IS NULL;
```

**Run migration:**

```bash
cd apps/api
pnpm tsx src/scripts/reset-and-migrate.ts
```

---

## Step 2: Add Shared Types

**File:** `packages/shared/src/types.ts`

```typescript
// Add to existing types
export interface Contact {
  id: string;
  organizationId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country: string;
  tags: string[];
  customFields: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
}
```

---

## Step 3: Update Kysely Schema

**File:** `apps/api/src/infrastructure/database/kysely.ts`

```typescript
import type { Contact } from '@dl/shared/types';

export interface Database {
  // ... existing tables
  contacts: Contact;
}
```

---

## Step 4: Generate Feature Module

```bash
cd apps/api
pnpm tsx scripts/generate-feature.ts contacts
```

This creates:

```
src/modules/contacts/
├── index.ts
├── routes.ts
├── service.ts
├── validation.ts
├── types.ts
└── repositories/
    └── contact.repository.ts
```

---

## Step 5: Implement Repository Custom Methods

**File:** `apps/api/src/modules/contacts/repositories/contact.repository.ts`

**Replace generated file with:**

```typescript
import { BaseRepository } from '../../../infrastructure/database/base-repository.js';
import { Contact } from '@dl/shared/types';
import { sql } from 'kysely';

export class ContactRepository extends BaseRepository<'contacts', Contact> {
  constructor() {
    super('contacts');
  }

  /**
   * Search contacts by name or email (full-text search)
   */
  async search(organizationId: string, searchQuery: string): Promise<Contact[]> {
    return this.database
      .selectFrom('contacts')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where(
        sql`to_tsvector('english', coalesce(first_name, '') || ' ' || coalesce(last_name, '') || ' ' || coalesce(email, ''))`,
        '@@',
        sql`plainto_tsquery('english', ${searchQuery})`
      )
      .selectAll()
      .execute() as Promise<Contact[]>;
  }

  /**
   * Find contact by email
   */
  async findByEmail(organizationId: string, email: string): Promise<Contact | null> {
    const result = await this.query()
      .where('organization_id', '=', organizationId)
      .where('email', '=', email.toLowerCase())
      .selectAll()
      .executeTakeFirst();

    return (result as Contact) || null;
  }

  /**
   * Find contacts by tags
   */
  async findByTags(organizationId: string, tags: string[]): Promise<Contact[]> {
    return this.database
      .selectFrom('contacts')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where(sql`tags && ${sql`ARRAY[${sql.join(tags.map((t) => sql.lit(t)))}]`}`)
      .selectAll()
      .execute() as Promise<Contact[]>;
  }

  /**
   * Get top donors by total donation amount
   */
  async getTopDonors(organizationId: string, limit = 10) {
    return this.database
      .selectFrom('contacts')
      .innerJoin('donations', 'donations.contact_id', 'contacts.id')
      .where('contacts.organization_id', '=', organizationId)
      .where('contacts.deleted_at', 'is', null)
      .where('donations.status', '=', 'completed')
      .groupBy('contacts.id')
      .select([
        'contacts.id',
        'contacts.first_name',
        'contacts.last_name',
        'contacts.email',
        (eb) => eb.fn.sum<number>('donations.amount').as('totalDonated'),
        (eb) => eb.fn.count<number>('donations.id').as('donationCount'),
      ])
      .orderBy('totalDonated', 'desc')
      .limit(limit)
      .execute();
  }

  /**
   * Get donors (contacts with at least one donation)
   */
  async getDonors(organizationId: string): Promise<Contact[]> {
    return this.database
      .selectFrom('contacts')
      .innerJoin('donations', 'donations.contact_id', 'contacts.id')
      .where('contacts.organization_id', '=', organizationId)
      .where('contacts.deleted_at', 'is', null)
      .where('donations.status', '=', 'completed')
      .select([
        'contacts.id',
        'contacts.organization_id',
        'contacts.email',
        'contacts.first_name',
        'contacts.last_name',
        'contacts.phone',
        'contacts.address_line1',
        'contacts.address_line2',
        'contacts.city',
        'contacts.state',
        'contacts.postal_code',
        'contacts.country',
        'contacts.tags',
        'contacts.custom_fields',
        'contacts.created_at',
        'contacts.updated_at',
      ])
      .distinct()
      .execute() as Promise<Contact[]>;
  }
}

export const contactRepository = new ContactRepository();
```

---

## Step 6: Implement Service Business Logic

**File:** `apps/api/src/modules/contacts/service.ts`

**Update with:**

```typescript
import { ContactRepository, contactRepository } from './repositories/contact.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { NotFoundError, ConflictError } from '../../infrastructure/errors/index.js';
import type { CreateContactDto, UpdateContactDto, ContactFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';
import type { Contact } from '@dl/shared/types';

export class ContactService {
  constructor(private readonly repository: ContactRepository = contactRepository) {}

  async listContacts(
    organizationId: string,
    filters: ContactFiltersDto
  ): Promise<PaginationResult<Contact>> {
    const cacheKey = `contacts:list:${organizationId}:${JSON.stringify(filters)}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      300 // 5 minutes
    );
  }

  async getContact(organizationId: string, contactId: string): Promise<Contact> {
    const contact = await this.repository.findById(contactId);

    if (!contact || contact.organization_id !== organizationId) {
      throw new NotFoundError('Contact not found', 'CONTACT_NOT_FOUND');
    }

    return contact;
  }

  async createContact(
    organizationId: string,
    data: CreateContactDto,
    userId: string
  ): Promise<Contact> {
    // Check for duplicate email
    const existing = await this.repository.findByEmail(organizationId, data.email);
    if (existing) {
      throw new ConflictError('Contact with this email already exists', 'DUPLICATE_EMAIL');
    }

    const contact = await this.repository.create(
      {
        organization_id: organizationId,
        email: data.email,
        first_name: data.firstName,
        last_name: data.lastName,
        phone: data.phone,
        address_line1: data.addressLine1,
        address_line2: data.addressLine2,
        city: data.city,
        state: data.state,
        postal_code: data.postalCode,
        country: data.country || 'US',
        tags: data.tags || [],
        custom_fields: data.customFields || {},
      } as any,
      userId
    );

    await this.invalidateListCache(organizationId);
    return contact;
  }

  async updateContact(
    organizationId: string,
    contactId: string,
    data: UpdateContactDto,
    userId: string
  ): Promise<Contact> {
    const contact = await this.getContact(organizationId, contactId);

    // If email changed, check for duplicates
    if (data.email && data.email !== contact.email) {
      const existing = await this.repository.findByEmail(organizationId, data.email);
      if (existing && existing.id !== contactId) {
        throw new ConflictError('Contact with this email already exists', 'DUPLICATE_EMAIL');
      }
    }

    const updated = await this.repository.update(
      contactId,
      {
        email: data.email,
        first_name: data.firstName,
        last_name: data.lastName,
        phone: data.phone,
        address_line1: data.addressLine1,
        address_line2: data.addressLine2,
        city: data.city,
        state: data.state,
        postal_code: data.postalCode,
        country: data.country,
        tags: data.tags,
        custom_fields: data.customFields,
      } as any,
      userId
    );

    if (!updated) {
      throw new NotFoundError('Contact not found', 'CONTACT_NOT_FOUND');
    }

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteContact(organizationId: string, contactId: string, userId: string): Promise<void> {
    await this.getContact(organizationId, contactId);

    const deleted = await this.repository.softDelete(contactId, userId);
    if (!deleted) {
      throw new NotFoundError('Contact not found', 'CONTACT_NOT_FOUND');
    }

    await this.invalidateListCache(organizationId);
  }

  async searchContacts(organizationId: string, query: string): Promise<Contact[]> {
    return this.repository.search(organizationId, query);
  }

  async getTopDonors(organizationId: string, limit = 10) {
    const cacheKey = `contacts:top-donors:${organizationId}:${limit}`;
    return cache.getOrSet(
      cacheKey,
      () => this.repository.getTopDonors(organizationId, limit),
      600 // 10 minutes
    );
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    const pattern = `contacts:list:${organizationId}:*`;
    await cache.deletePattern?.(pattern);
  }
}

export const contactService = new ContactService();
```

---

## Step 7: Add Validation Schemas

**File:** `apps/api/src/modules/contacts/validation.ts`

**Update with:**

```typescript
import { z } from 'zod';

export const createContactSchema = z.object({
  email: z.string().email().toLowerCase(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  phone: z.string().optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().length(2).default('US'),
  tags: z.array(z.string()).optional(),
  customFields: z.record(z.unknown()).optional(),
});

export const updateContactSchema = createContactSchema.partial();

export const contactFiltersSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export type CreateContactDto = z.infer<typeof createContactSchema>;
export type UpdateContactDto = z.infer<typeof updateContactSchema>;
export type ContactFiltersDto = z.infer<typeof contactFiltersSchema>;
```

---

## Step 8: Routes (Already Generated)

Routes are already generated by the script. Just verify they look correct.

---

## Step 9: Add RBAC Permissions

**File:** `apps/api/src/infrastructure/auth/permissions.ts`

```typescript
export enum Permission {
  // ... existing permissions

  // Contact permissions
  CONTACT_CREATE = 'contact:create',
  CONTACT_READ = 'contact:read',
  CONTACT_UPDATE = 'contact:update',
  CONTACT_DELETE = 'contact:delete',
}

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  Owner: [
    // ... all existing permissions
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
    Permission.CONTACT_DELETE,
  ],
  Admin: [
    // ... all existing permissions
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
    Permission.CONTACT_DELETE,
  ],
  Member: [
    // ... existing
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
  ],
  Viewer: [
    // ... existing
    Permission.CONTACT_READ,
  ],
};
```

---

## Step 10: Register Routes in Server

**File:** `apps/api/src/server.ts`

```typescript
// Add import at top
import { contactRoutes } from './modules/contacts/routes.js';

// Add after other route registrations
await server.register(contactRoutes);
```

---

## Step 11: Connect to AI Tools

**File:** `apps/api/src/infrastructure/ai/agent-tools.ts`

**Update `executeToolCall()` function:**

```typescript
import { contactService } from '../../modules/contacts/service.js';
import type { CreateContactDto } from '../../modules/contacts/validation.js';

export async function executeToolCall(
  toolName: string,
  parameters: Record<string, unknown>,
  context: { organizationId: string; userId: string }
): Promise<any> {
  switch (toolName) {
    case 'search_contacts': {
      const { query, limit = 20 } = parameters as { query: string; limit?: number };
      const results = await contactService.searchContacts(context.organizationId, query);
      return results.slice(0, limit);
    }

    case 'get_contact_details': {
      const { contactId } = parameters as { contactId: string };
      return contactService.getContact(context.organizationId, contactId);
    }

    case 'create_contact': {
      const data = parameters as CreateContactDto;
      return contactService.createContact(context.organizationId, data, context.userId);
    }

    // ... other cases

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}
```

---

## Step 12: Test End-to-End

### Test 1: Create Contact via API

```bash
curl -X POST http://localhost:3001/api/contacts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "email": "john@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "phone": "+1234567890",
    "tags": ["vip", "donor"]
  }'
```

### Test 2: List Contacts

```bash
curl http://localhost:3001/api/contacts?page=1&limit=20 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Test 3: Search Contacts

```bash
curl http://localhost:3001/api/contacts?search=john \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Test 4: Test AI Tool

```bash
curl -X POST http://localhost:3001/api/ai/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "messages": [
      {
        "role": "user",
        "content": "Search for contacts named John"
      }
    ]
  }'
```

---

## ✅ Complete! You Now Have:

- ✅ Full CRUD API for contacts
- ✅ Pagination and search
- ✅ Soft deletes
- ✅ RBAC protection
- ✅ Caching
- ✅ Type safety end-to-end
- ✅ AI tool integration
- ✅ Business logic in service layer
- ✅ Clean architecture

---

## 🔄 Repeat for Other Features

Now that you've done Contacts, repeat the same pattern for:

1. **Campaigns** - `pnpm tsx scripts/generate-feature.ts campaigns`
2. **Donations** - `pnpm tsx scripts/generate-feature.ts donations`
3. **Analytics** - `pnpm tsx scripts/generate-feature.ts analytics`
4. **Reports** - `pnpm tsx scripts/generate-feature.ts reports`

Each feature takes ~30 minutes instead of 4 hours.

**That's a 10/10 enterprise architecture in action.** 🚀
