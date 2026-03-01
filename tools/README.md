# Code Generation System

Enterprise-grade code generation tools for rapid development with consistency and best practices built-in.

## 🚀 Quick Start

```bash
# Generate complete feature (migration, API, permissions, frontend, tests)
pnpm gen feature contacts --app web --full --yes

# Generate individual components
pnpm gen api contacts              # API client + React Query hooks
pnpm gen migration create-contacts # Database migration with RLS
pnpm gen permissions contacts      # Permission system
pnpm gen tests contacts --all      # Unit + Integration + E2E tests
```

## 📦 Generators

### 1. Database Seeder Generator (`gen seeder`) ⭐ NEW

Generates database seeders for different environments.

```bash
pnpm gen seeder contacts
pnpm seed:dev      # Seed development data
pnpm seed:demo     # Seed demo data
pnpm seed:test     # Seed test data
```

**Features:**

- ✅ Environment-specific seeds (dev, demo, test)
- ✅ Realistic data with Faker.js
- ✅ Relationship handling
- ✅ Idempotent (can re-run)
- ✅ Multi-tenant isolation

**Generated files:**

```
apps/api/src/scripts/
├── seed.ts                    # Master seeder
└── seeders/
    ├── contacts.ts            # Feature seeder
    ├── organizations.ts       # Org seeder
    └── users.ts              # User seeder
```

### 2. Pre-commit Hooks Generator (`gen precommit`) ⭐ NEW

Sets up Husky with pre-commit hooks.

```bash
pnpm gen precommit
pnpm install
pnpm prepare
pnpm commit  # Interactive commit builder
```

**Features:**

- ✅ Auto-linting on commit
- ✅ Type checking
- ✅ Test running
- ✅ Conventional commit validation
- ✅ Interactive commit builder

**Generated files:**

```
.husky/
├── pre-commit               # Run linting, type-check, tests
├── commit-msg              # Validate commit message
└── pre-push                # Run all tests
.lintstagedrc.js            # Lint-staged config
.commitlintrc.js            # Commitlint config
PRE_COMMIT_HOOKS.md         # Complete guide
```

### 3. Type-Safe Environment Variables Generator (`gen env`) ⭐ NEW

Generates Zod schemas for environment variable validation.

```bash
pnpm gen env
pnpm install
cp .env.example .env
# Fill in values
```

**Features:**

- ✅ Runtime validation with Zod
- ✅ TypeScript type inference
- ✅ Clear error messages
- ✅ Default values
- ✅ Documentation in schema

**Generated files:**

```
packages/shared/src/env.ts   # Shared env schema
apps/api/src/env.ts          # API env schema
apps/web/src/env.ts          # Web env schema
.env.example                 # Root env template
ENV_VARIABLES.md             # Complete guide
```

### 4. VSCode Workspace Generator (`gen vscode`) ⭐ NEW

Generates VSCode workspace configuration.

```bash
pnpm gen vscode
# Reload VSCode window
# Install recommended extensions
```

**Features:**

- ✅ Auto-formatting on save
- ✅ ESLint auto-fix
- ✅ Debug configurations
- ✅ Custom tasks
- ✅ Code snippets
- ✅ Recommended extensions

**Generated files:**

```
.vscode/
├── settings.json            # Workspace settings
├── extensions.json          # Recommended extensions
├── launch.json             # Debug configs
├── tasks.json              # Custom tasks
└── react.code-snippets     # Code snippets
VSCODE_GUIDE.md             # Complete guide
```

### 5. Feature Generator (`gen feature`)

Generates complete frontend feature with:

- ✅ List and detail pages
- ✅ Create/edit/delete forms
- ✅ Error boundaries
- ✅ Loading skeletons
- ✅ Optimistic updates
- ✅ WebSocket real-time updates
- ✅ Permission-based UI
- ✅ Accessibility (ARIA, keyboard nav)

```bash
pnpm gen feature contacts --app web
pnpm gen feature campaigns --app admin
```

**Generated files:**

```
apps/web/src/features/contacts/
├── page.tsx                      # List page
├── [id]/page.tsx                 # Detail page
├── components/
│   ├── ContactForm.tsx           # Create/edit form
│   ├── DeleteContactDialog.tsx   # Delete confirmation
│   ├── ContactErrorBoundary.tsx  # Error boundary
│   └── ContactSkeleton.tsx       # Loading states
├── hooks/
│   ├── useContactsQuery.ts       # List query hook
│   ├── useContactQuery.ts        # Detail query hook
│   ├── useContactMutations.ts    # Mutation hooks
│   ├── useContactPermissions.ts  # Permission hook
│   └── useContactRealtime.ts     # WebSocket hook
└── types/
    └── index.ts                  # TypeScript types
```

### 2. API Client Generator (`gen api`)

Generates type-safe API client and React Query hooks by scanning backend routes.

```bash
pnpm gen api contacts        # Single module
pnpm gen api --all           # All modules
```

**Features:**

- 🔍 Auto-scans backend route files
- 📦 Generates type-safe client functions
- 🪝 Creates React Query hooks (useQuery, useMutation)
- ♻️ Automatic cache invalidation
- 🔄 Optimistic updates with rollback
- 🔐 Authentication headers
- ⚡ Request/response unwrapping

**Generated files:**

```
packages/api/src/
├── client.ts                # Base HTTP client
├── api/
│   └── contact.ts           # Contact API client
├── hooks/
│   ├── useContactQuery.ts   # Query hooks
│   └── useContactMutations.ts # Mutation hooks
├── types/
│   └── contacts.ts          # TypeScript types
└── index.ts                 # Barrel export
```

### 3. Migration Generator (`gen migration`)

Generates PostgreSQL migrations with enterprise features.

```bash
pnpm gen migration create-contacts \
  --fields "name:string!required,email:email!unique,phone:string" \
  --refs "organization_id:organizations.cascade,created_by:users"
```

**Features:**

- 🆔 UUID primary keys
- 🏢 Multi-tenant isolation (organization_id)
- 📝 Audit trail (created_at, updated_at, created_by)
- 🗑️ Soft deletes (deleted_at)
- 🔍 Full-text search indexes
- 🔒 Row Level Security (RLS) policies
- ⚡ Automatic triggers (update timestamps)
- 🔗 Foreign key constraints

**Field types:**

```
string, text, number, int, integer, bigint, float, double,
boolean, bool, date, datetime, timestamp, json, jsonb,
uuid, email, url, array
```

**Field modifiers:**

```
!required    # NOT NULL constraint
!unique      # UNIQUE constraint
=value       # Default value
```

**Examples:**

```bash
# Simple table
pnpm gen migration create-tags \
  --fields "name:string!required!unique,color:string=blue"

# With foreign keys and no org (global table)
pnpm gen migration create-settings \
  --fields "key:string!required!unique,value:jsonb" \
  --no-org

# Complex table
pnpm gen migration create-donations \
  --fields "amount:number!required,status:string=pending,metadata:jsonb" \
  --refs "contact_id:contacts.cascade,campaign_id:campaigns.set_null"
```

### 4. Test Generator (`gen tests`)

Generates comprehensive test suites.

```bash
pnpm gen tests contacts --all                    # All tests
pnpm gen tests contacts --unit --integration     # Specific types
```

**Test types:**

#### Unit Tests

- ✅ API client functions
- ✅ React Query hooks
- ✅ Utility functions
- ✅ Custom hooks

#### Integration Tests

- ✅ API endpoint testing
- ✅ Database operations
- ✅ Multi-tenant isolation
- ✅ Permission validation
- ✅ Soft delete behavior

#### E2E Tests (Playwright)

- ✅ Full user workflows
- ✅ CRUD operations
- ✅ Form validation
- ✅ Permission-based UI
- ✅ Real-time updates

#### Test Fixtures

- ✅ Mock data generators
- ✅ Factory functions
- ✅ Faker integration

**Generated files:**

```
# Unit tests
apps/web/src/features/contacts/__tests__/
├── contact-api.test.ts
├── use-contact-query.test.ts
└── use-contact-mutations.test.ts

# Integration tests
apps/api/src/modules/contacts/__tests__/
└── contacts.integration.test.ts

# E2E tests
tests/e2e/contacts/
└── contacts.spec.ts

# Fixtures
tests/fixtures/contacts/
└── contact.ts
```

### 5. Permission Generator (`gen permissions`)

Generates complete permission system.

```bash
pnpm gen permissions contacts
pnpm gen permissions campaigns --actions create,read,update,delete,manage
```

**Features:**

- 🔐 Permission constants and types
- 🗄️ PostgreSQL RLS policies
- 🛡️ Backend middleware
- ⚛️ React permission hooks
- 👥 Role-based access control
- 📝 Item-level ownership checks

**Generated files:**

```
# Shared constants
packages/shared/src/permissions/
└── contact.ts                    # Permission constants

# Database policies
apps/api/src/infrastructure/database/policies/
└── contacts-policies.sql         # RLS policies

# Backend middleware
apps/api/src/modules/contacts/
└── permissions.ts                # Permission checks

# Frontend hooks
apps/web/src/features/contacts/hooks/
└── useContactPermissions.ts      # Permission hook

# Role seeder
apps/api/src/scripts/seeders/
└── seed-contact-permissions.ts   # Seed default roles
```

**Usage in code:**

```typescript
// Frontend
import { useContactPermissions } from './hooks/useContactPermissions';

function ContactList() {
  const { canCreate, canUpdate, canDelete, canModifyItem } = useContactPermissions();

  return (
    <>
      {canCreate && <Button>Create Contact</Button>}
      {canDelete && <Button onClick={handleDelete}>Delete</Button>}
    </>
  );
}

// Backend
import { contactMiddleware } from './permissions';

app.post('/api/contacts',
  { preHandler: [requireAuth, contactMiddleware.create] },
  async (request, reply) => {
    // Route handler
  }
);
```

## 🎯 Full Workflow Example

Complete workflow to create a new feature:

```bash
# 1. Generate database migration
pnpm gen migration create-campaigns \
  --fields "name:string!required,goal:number,status:string=draft" \
  --refs "organization_id:organizations"

# 2. Run migration
pnpm db:migrate

# 3. Generate API client
pnpm gen api campaigns

# 4. Generate permissions
pnpm gen permissions campaigns

# 5. Seed permissions
pnpm tsx apps/api/src/scripts/seeders/seed-campaign-permissions.ts

# 6. Generate frontend feature
pnpm gen feature campaigns --app web

# 7. Generate tests
pnpm gen tests campaigns --all

# 8. Run tests
pnpm test campaigns

# 9. Start dev server
pnpm dev
```

Or use the full workflow command:

```bash
pnpm gen feature campaigns --full --yes
```

## 🛠️ Architecture

### Template System

All generators use a shared template system with:

- **Consistent formatting** - All generated code follows the same style
- **Type safety** - Templates are type-checked
- **Composability** - Templates can be combined
- **AST manipulation** - Uses ts-morph for complex TypeScript generation

### Shared Utilities

```typescript
// tools/lib/generator-utils.ts
- String utilities (toPascalCase, toCamelCase, etc.)
- File operations (writeFile, readFile, etc.)
- TypeScript AST manipulation
- CLI helpers
- Progress tracking

// tools/lib/templates.ts
- Reusable component templates
- Error boundaries
- Loading skeletons
- Optimistic update hooks
- WebSocket hooks
- Permission hooks
```

## 🎨 Customization

### Custom Templates

Create custom templates in `tools/lib/templates.ts`:

```typescript
export function generateCustomComponent(ctx: TemplateContext): string {
  return dedent(`
    // Your custom template
    export function ${ctx.EntityName}Custom() {
      // ...
    }
  `);
}
```

### Template Context

All templates receive a context object:

```typescript
interface TemplateContext {
  featureName: string; // contacts
  entityName: string; // contact
  EntityName: string; // Contact
  ENTITY_NAME: string; // CONTACT
  fields?: FieldDefinition[];
  routes?: RouteDefinition[];
  permissions?: PermissionDefinition[];
}
```

## 📚 Best Practices

### 1. Always Generate Tests

```bash
# Generate feature with tests
pnpm gen feature contacts --app web
pnpm gen tests contacts --all
```

### 2. Run Migrations Before API Generation

```bash
# Migrations first
pnpm gen migration create-contacts --fields "name:string"
pnpm db:migrate

# Then API client
pnpm gen api contacts
```

### 3. Seed Permissions After Generation

```bash
pnpm gen permissions contacts
pnpm tsx apps/api/src/scripts/seeders/seed-contact-permissions.ts
```

### 4. Review Generated Code

Always review generated files before committing:

- Check for placeholder TODOs
- Verify field types match your needs
- Customize validation rules
- Add feature-specific logic

### 5. Use Type Safety

Generated code is fully type-safe:

```typescript
// Types are imported from @dl/shared
import type { Contact, CreateContactInput } from '@dl/shared';

// API client is type-safe
const contact = await contactApi.create({
  name: 'John Doe',
  email: 'john@example.com',
  // TypeScript error if fields don't match CreateContactInput
});
```

## 🔧 Configuration

### Generator Options

Each generator supports various options:

```bash
# Feature generator
--app web|admin|donor     # Target app
--skip-api                # Skip API client generation
--dry-run                 # Preview without writing

# Migration generator
--fields                  # Field definitions
--refs                    # Foreign key references
--no-org                  # Skip organization_id
--no-audit                # Skip audit fields
--no-soft-delete          # Skip soft delete

# Test generator
--unit                    # Unit tests only
--integration             # Integration tests only
--e2e                     # E2E tests only
--fixtures                # Test fixtures only
--all                     # All test types

# Permission generator
--actions                 # Custom actions (default: create,read,update,delete,manage)
```

## 🚀 Performance

All generators are optimized for speed:

- ⚡ Parallel file generation
- 🗜️ Minimal dependencies
- 🎯 Smart caching
- 📦 Efficient AST manipulation

Average generation times:

- API client: ~100ms
- Migration: ~50ms
- Frontend feature: ~200ms
- Tests: ~150ms
- Permissions: ~100ms

## 🤝 Contributing

To add a new generator:

1. Create `tools/scripts/generate-your-feature.ts`
2. Add to `tools/cli.ts` GENERATORS object
3. Create templates in `tools/lib/templates.ts`
4. Add tests in `tools/__tests__/`
5. Update this README

## 📝 License

MIT
