# 🎨 Frontend Foundation - Complete Infrastructure Map

This document catalogs **ALL** frontend infrastructure/foundation folders that must be in place before building features.

---

## 📊 **Foundation Overview**

Frontend infrastructure is split across:

1. **App-specific** (`apps/web/src/`) - Org web infrastructure
2. **Shared UI** (`packages/ui/`) - Reusable components
3. **API Client** (`packages/api/`) - API calls + React Query

---

## 🏗️ **1. App-Specific Foundation** (`apps/web/src/`)

### **Critical Infrastructure (Must Have)**

#### 📁 **`components/providers/`** [Priority P0]

**Purpose:** Global app providers (auth, theme, React Query, etc.)

```
✅ app-providers.tsx               # Root provider wrapper (wraps everything)
✅ theme-provider.tsx              # Dark mode + theme system
✅ network-status-provider.tsx     # Online/offline detection
✅ index.ts                        # Export all providers
```

**Why Critical:** Every feature needs these providers wrapping the app.

**Location in old project:**

```
dl-v2/apps/org-web/src/components/providers/
```

---

#### 📁 **`lib/api/`** [Priority P0]

**Purpose:** API client configuration

```
✅ client.ts                       # Base API client (fetch wrapper)
✅ index.ts                        # Export client
```

**Why Critical:** Every feature needs to call the API.

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/api/
```

---

#### 📁 **`lib/config/`** [Priority P0]

**Purpose:** Environment configuration

```
✅ env.schema.ts                   # Zod schema for env validation
✅ env.ts                          # Validated env variables
```

**Why Critical:** Access to API_URL, feature flags, etc.

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/config/
```

---

#### 📁 **`components/error-boundaries/`** [Priority P0]

**Purpose:** Error handling UI

```
✅ app-error-boundary.tsx          # Global error boundary
✅ feature-error-boundary.tsx      # Feature-level error boundary
```

**Why Critical:** Graceful error handling for all features.

**Location in old project:**

```
dl-v2/apps/org-web/src/components/error-boundaries/
```

---

#### 📁 **`components/layout/`** [Priority P0]

**Purpose:** App layout structure

```
✅ app-sidebar.tsx                 # Main navigation sidebar
✅ header.tsx                      # Top header/navbar
✅ dashboard-layout.tsx            # Dashboard wrapper
✅ public-layout.tsx               # Public pages wrapper
```

**Why Critical:** Every page needs a layout.

**Location in old project:**

```
dl-v2/apps/org-web/src/components/layout/
```

---

#### 📁 **`middleware.ts`** [Priority P0]

**Purpose:** Next.js middleware (auth, redirects)

```
✅ middleware.ts                   # Auth checks, redirects
```

**Why Critical:** Route protection, authentication flow.

**Location in old project:**

```
dl-v2/apps/org-web/src/middleware.ts
```

---

### **Important Infrastructure (Need Soon)**

#### 📁 **`contexts/`** [Priority P1]

**Purpose:** React Context providers

```
✅ app-context.tsx                 # Global app state
✅ global-filter-context.tsx       # Branch/org filters
✅ surface-context.tsx             # Workspace context
```

**Why Important:** Features need global state access.

**Location in old project:**

```
dl-v2/apps/org-web/src/contexts/
```

---

#### 📁 **`hooks/`** [Priority P1]

**Purpose:** Shared React hooks

```
✅ use-toast.ts                    # Toast notifications
✅ use-analytics.ts                # Analytics tracking
✅ use-branch-filter.ts            # Organization branch filtering
✅ use-notification-toasts.tsx     # Real-time notifications
✅ use-undo-delete.ts              # Undo functionality
```

**Why Important:** Features reuse these hooks.

**Location in old project:**

```
dl-v2/apps/org-web/src/hooks/
```

---

#### 📁 **`lib/navigation/`** [Priority P1]

**Purpose:** Navigation system

```
✅ app-registry.ts                 # App/workspace registry
✅ types.ts                        # Navigation types
✅ configs/                        # Nav configs per section
   ├── crm-nav.ts
   ├── fundraising-nav.ts
   ├── analytics-nav.ts
   └── settings-nav.ts
```

**Why Important:** Sidebar navigation, routing.

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/navigation/
```

---

#### 📁 **`lib/utils/`** [Priority P1]

**Purpose:** Utility functions

```
✅ cn.ts                           # Class name merger (tailwind)
✅ format-currency.ts              # Currency formatting
✅ format-date.ts                  # Date formatting
✅ url-validation.ts               # URL validation
```

**Why Important:** Every feature uses utilities.

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/utils/
dl-v2/packages/core/shared/src/utils/
```

---

### **Nice to Have Infrastructure**

#### 📁 **`lib/analytics/`** [Priority P2]

**Purpose:** Analytics tracking

```
✅ analytics-client.ts             # PostHog/GA integration
✅ posthog-provider.tsx            # PostHog provider
```

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/analytics/
```

---

#### 📁 **`lib/observability/`** [Priority P2]

**Purpose:** Logging, metrics, tracing

```
✅ logger.ts                       # Client-side logger
✅ metrics.ts                      # Performance metrics
✅ audit.ts                        # Audit logging
✅ context.ts                      # Request context
```

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/observability/
```

---

#### 📁 **`lib/cache/`** [Priority P3]

**Purpose:** Client-side caching

```
✅ cdn-purge.ts                    # CDN cache purging
```

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/cache/
```

---

#### 📁 **`lib/plugins/`** [Priority P3]

**Purpose:** Plugin system

```
✅ plugin-manager.ts               # Plugin loader
✅ plugin-sdk.ts                   # Plugin SDK
✅ runtime-loader.ts               # Dynamic loading
```

**Location in old project:**

```
dl-v2/apps/org-web/src/lib/plugins/
```

---

#### 📁 **`components/feedback/`** [Priority P3]

**Purpose:** User feedback components

```
✅ loading-spinner.tsx             # Loading states
✅ empty-state.tsx                 # Empty state UI
✅ error-message.tsx               # Error display
```

**Location in old project:**

```
dl-v2/apps/org-web/src/components/feedback/
```

---

## 🎨 **2. Shared UI Package** (`packages/ui/`)

### **Critical Components**

#### 📁 **`components/ui/`** [Priority P0]

**Purpose:** shadcn/ui base components

```
✅ button.tsx                      # Button component
✅ input.tsx                       # Input component
✅ select.tsx                      # Select dropdown
✅ dialog.tsx                      # Modal/dialog
✅ dropdown-menu.tsx               # Dropdown menu
✅ card.tsx                        # Card container
✅ badge.tsx                       # Badge/chip
✅ table.tsx                       # Table component
✅ form.tsx                        # Form wrapper
✅ toast.tsx                       # Toast notifications
... (50+ shadcn components)
```

**Why Critical:** Every feature uses these components.

**Location in old project:**

```
dl-v2/packages/core/ui/src/components/ui/
```

---

#### 📁 **`components/data-table/`** [Priority P0]

**Purpose:** Advanced data table

```
✅ data-table.tsx                  # Main table component
✅ data-table-toolbar.tsx          # Table toolbar
✅ data-table-pagination.tsx       # Pagination controls
✅ data-table-column-header.tsx    # Sortable headers
```

**Why Critical:** Most features need tables.

**Location in old project:**

```
dl-v2/packages/core/ui/src/components/data-table/
```

---

#### 📁 **`hooks/`** [Priority P1]

**Purpose:** Shared UI hooks

```
✅ use-toast.ts                    # Toast hook
✅ use-media-query.ts              # Responsive hook
✅ use-debounce.ts                 # Debounce hook
```

**Location in old project:**

```
dl-v2/packages/core/ui/src/hooks/
```

---

#### 📁 **`lib/`** [Priority P0]

**Purpose:** UI utilities

```
✅ utils.ts                        # cn() and other utils
```

**Location in old project:**

```
dl-v2/packages/core/ui/src/lib/
```

---

#### 📁 **`providers/`** [Priority P1]

**Purpose:** Shared providers

```
✅ auth-provider.tsx               # Auth context
✅ api-provider.tsx                # API hooks provider
```

**Location in old project:**

```
dl-v2/packages/core/ui/src/providers/
```

---

## 🔌 **3. API Client Package** (`packages/api/`)

### **Critical Infrastructure**

#### 📁 **`clients/`** [Priority P0]

**Purpose:** API service clients

```
✅ base-client.ts                  # Base fetch client
✅ campaigns.ts                    # Campaigns API
✅ donations.ts                    # Donations API
✅ contacts.ts                     # Contacts API
... (one file per entity)
```

**Why Critical:** Features call these to access data.

**Location in old project:**

```
dl-v2/packages/core/api-client/src/services/
dl-v2/packages/core/api-client/src/generated/services/
```

---

#### 📁 **`hooks/`** [Priority P0]

**Purpose:** React Query hooks

```
✅ use-campaigns.ts                # useCampaigns(), useCreateCampaign()
✅ use-donations.ts                # useDonations(), useCreateDonation()
✅ use-contacts.ts                 # useContacts(), useCreateContact()
... (one file per entity)
```

**Why Critical:** Features use these hooks to fetch/mutate data.

**Location in old project:**

```
dl-v2/packages/core/api-client/src/hooks/
dl-v2/packages/core/api-client/src/generated/hooks/
```

---

#### 📁 **`types/`** [Priority P0]

**Purpose:** API response types

```
✅ index.ts                        # Export all types
```

**Why Critical:** Type-safe API calls.

**Location in old project:**

```
dl-v2/packages/core/api-client/src/types/
dl-v2/packages/core/api-client/src/generated/types/
```

---

## 📋 **Foundation Checklist**

### **Phase 1: Absolute Minimum (Can't Build Without)**

```
□ packages/ui/src/components/ui/          # shadcn components
□ packages/ui/src/lib/utils.ts            # cn() utility
□ packages/api/src/clients/               # API clients
□ packages/api/src/hooks/                 # React Query hooks
□ apps/web/src/components/providers/      # Root providers
□ apps/web/src/lib/api/client.ts          # API client config
□ apps/web/src/lib/config/env.ts          # Environment config
□ apps/web/src/middleware.ts              # Auth middleware
```

**Estimate:** 6-8 hours to copy + adapt

---

### **Phase 2: Essential UI (Need for Most Features)**

```
□ apps/web/src/components/layout/         # Layouts
□ apps/web/src/components/error-boundaries/ # Error handling
□ packages/ui/src/components/data-table/  # Data table
□ packages/ui/src/providers/              # Shared providers
□ apps/web/src/hooks/                     # Shared hooks
□ apps/web/src/contexts/                  # Global contexts
```

**Estimate:** 4-6 hours

---

### **Phase 3: Advanced Features**

```
□ apps/web/src/lib/navigation/            # Navigation system
□ apps/web/src/lib/analytics/             # Analytics
□ apps/web/src/lib/observability/         # Logging/metrics
□ apps/web/src/lib/plugins/               # Plugin system
```

**Estimate:** 6-8 hours

---

## 🎯 **Priority Order for Migration**

### **Day 1: Shared UI Package**

```bash
1. Copy packages/core/ui → packages/ui
   - components/ui/ (shadcn)
   - components/data-table/
   - lib/utils.ts
   - hooks/

Time: 3-4 hours
```

### **Day 2: API Client Package**

```bash
2. Copy packages/core/api-client → packages/api
   - clients/
   - hooks/
   - types/

Time: 2-3 hours
```

### **Day 3: App Foundation**

```bash
3. Copy app infrastructure
   - components/providers/
   - lib/api/
   - lib/config/
   - middleware.ts

Time: 2-3 hours
```

### **Day 4: Layouts & Error Handling**

```bash
4. Copy UI infrastructure
   - components/layout/
   - components/error-boundaries/
   - hooks/
   - contexts/

Time: 3-4 hours
```

### **Day 5: Navigation & Advanced**

```bash
5. Copy advanced features
   - lib/navigation/
   - lib/analytics/
   - lib/observability/

Time: 4-6 hours
```

---

## 📦 **Copy Commands (Quick Start)**

```bash
# 1. Shared UI Package
cp -r dl-v2/packages/core/ui/src/* \
      dl-v2-clean/packages/ui/src/

# 2. API Client Package
cp -r dl-v2/packages/core/api-client/src/* \
      dl-v2-clean/packages/api/src/

# 3. App Providers
cp -r dl-v2/apps/org-web/src/components/providers/* \
      dl-v2-clean/apps/web/src/components/providers/

# 4. App Infrastructure
cp -r dl-v2/apps/org-web/src/lib/* \
      dl-v2-clean/apps/web/src/lib/

# 5. Hooks & Contexts
cp -r dl-v2/apps/org-web/src/hooks/* \
      dl-v2-clean/apps/web/src/hooks/
cp -r dl-v2/apps/org-web/src/contexts/* \
      dl-v2-clean/apps/web/src/contexts/

# 6. Layouts
cp -r dl-v2/apps/org-web/src/components/layout/* \
      dl-v2-clean/apps/web/src/components/layout/

# 7. Error Boundaries
cp -r dl-v2/apps/org-web/src/components/error-boundaries/* \
      dl-v2-clean/apps/web/src/components/error-boundaries/

# 8. Middleware
cp dl-v2/apps/org-web/src/middleware.ts \
   dl-v2-clean/apps/web/src/middleware.ts
```

Then fix imports:

```bash
# Find and replace import paths
find dl-v2-clean -type f -name "*.ts" -o -name "*.tsx" | \
  xargs sed -i 's/@dl\/core\/ui/@dl\/ui/g'
find dl-v2-clean -type f -name "*.ts" -o -name "*.tsx" | \
  xargs sed -i 's/@dl\/core\/api-client/@dl\/api/g'
find dl-v2-clean -type f -name "*.ts" -o -name "*.tsx" | \
  xargs sed -i 's/@dl\/core\/shared/@dl\/shared/g'
```

---

## 📊 **Summary Table**

| Layer              | Priority    | Files    | Time       | Location                                    |
| ------------------ | ----------- | -------- | ---------- | ------------------------------------------- |
| **Shared UI**      | P0 Critical | 100+     | 3-4h       | `packages/ui/`                              |
| **API Client**     | P0 Critical | 50+      | 2-3h       | `packages/api/`                             |
| **Providers**      | P0 Critical | 5        | 1h         | `apps/web/src/components/providers/`        |
| **Config**         | P0 Critical | 3        | 30m        | `apps/web/src/lib/config/`                  |
| **Middleware**     | P0 Critical | 1        | 30m        | `apps/web/src/middleware.ts`                |
| **Layouts**        | P1 High     | 10+      | 2h         | `apps/web/src/components/layout/`           |
| **Error Handling** | P1 High     | 3        | 1h         | `apps/web/src/components/error-boundaries/` |
| **Hooks**          | P1 High     | 10+      | 2h         | `apps/web/src/hooks/`                       |
| **Contexts**       | P1 High     | 3        | 1h         | `apps/web/src/contexts/`                    |
| **Navigation**     | P2 Medium   | 10+      | 3h         | `apps/web/src/lib/navigation/`              |
| **Analytics**      | P2 Medium   | 3        | 1h         | `apps/web/src/lib/analytics/`               |
| **Observability**  | P3 Low      | 5        | 2h         | `apps/web/src/lib/observability/`           |
| **Plugins**        | P3 Low      | 5        | 3h         | `apps/web/src/lib/plugins/`                 |
| **TOTAL**          | -           | **200+** | **22-26h** | -                                           |

---

## 🚀 **Recommended Approach**

### **Option 1: Copy Everything (Fastest)**

- Copy all foundation folders
- Fix imports globally
- Test
- **Time: 1-2 days**

### **Option 2: Build Minimum First (Cleanest)**

- Copy only P0 items
- Build first feature
- Add P1/P2/P3 as needed
- **Time: 3-4 days** (slower but cleaner)

### **Option 3: Hybrid (Recommended)**

- Copy P0 + P1 (critical + important)
- Build first feature
- Add P2/P3 later
- **Time: 2 days**

---

## ✅ **When Foundation is Complete**

You can build features when you have:

1. ✅ **Shared UI components** (`packages/ui`)
2. ✅ **API client + hooks** (`packages/api`)
3. ✅ **App providers** (React Query, auth, theme)
4. ✅ **Layouts** (sidebar, header)
5. ✅ **Error boundaries**
6. ✅ **Middleware** (auth protection)

With these 6 things, you can build your first feature! 🎉

---

**Want me to start copying the frontend foundation now?** I can do it in priority order! 🚀
