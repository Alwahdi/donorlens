# DL v2 Clean - Enterprise CRM

Clean, scalable monorepo architecture for nonprofit CRM platform.

## Structure

```
dl-v2-clean/
├── apps/
│   ├── web/          # Main org app (port 3000)
│   ├── donor/        # Donor portal (port 3002)
│   ├── admin/        # Platform admin (port 3003)
│   └── api/          # Fastify backend (port 3001)
│
└── packages/
    ├── shared/       # Types, schemas, utils
    ├── ui/           # Shared UI components
    ├── api/          # API client + React Query hooks
    ├── emails/       # React Email templates
    └── plugin-sdk/   # Plugin system SDK
```

## Quick Start

```bash
# Install dependencies
pnpm install

# Start everything
pnpm dev

# Or start individually:
pnpm --filter @dl/api-server dev     # Backend (port 3001)
pnpm --filter @dl/web dev            # Web app (port 3000)
pnpm --filter @dl/donor-portal dev   # Donor (port 3002)
pnpm --filter @dl/admin-panel dev    # Admin (port 3003)
```

## Development

- **Add a feature**: Create in `apps/web/src/features/[feature-name]/`
- **Add a component**: Shared → `packages/ui/src/components/`, App-specific → `apps/[app]/src/components/`
- **Add a type**: `packages/shared/src/types/`
- **Add an API endpoint**: `apps/api/src/modules/[module]/routes.ts`

## Rules

1. Features live in `apps/[app]/src/features/`
2. Shared code lives in `packages/`
3. No circular dependencies
4. No app-to-app imports

## Architecture Benefits

- ✅ **6 packages** (was 64+)
- ✅ **Zero duplication** - Single source of truth
- ✅ **Fast builds** - Turbo + pnpm workspaces
- ✅ **Clear ownership** - Features in apps, shared in packages
- ✅ **Scalable** - Easy to add features without touching existing code

## Migration from dl-v2

This is the clean architecture. To migrate from the old `dl-v2`:

1. Copy `packages/core/shared` → `packages/shared`
2. Copy `packages/core/ui` → `packages/ui`
3. Copy `packages/core/api-client` → `packages/api`
4. Copy `packages/app-backend` → `apps/api`
5. Copy `apps/org-web` → `apps/web` (move all features)
6. Copy `apps/donor-web` → `apps/donor`
7. Copy `apps/admin-web` → `apps/admin`
8. Fix imports and test

## Next Steps

1. Run `pnpm install`
2. Start migrating code from dl-v2
3. Delete old 47 plugin packages + 9 workspaces
4. Enjoy clean architecture! 🎉
