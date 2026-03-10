# Caching Strategy

DonorLens uses a multi-layer caching architecture for performance and consistency.

## Layer 1: Redis Cache (Server)

**Location**: `apps/api/src/infrastructure/cache/redis.ts`

- Primary server-side cache via `CacheService` interface
- `getOrSet<T>(key, factory, ttl)` pattern for cache-aside
- TTLs vary by data type:
  - Dashboard stats: 5 minutes
  - Contact lists: 2 minutes
  - Organization config: 10 minutes
- Pattern-based invalidation: `cache.deletePattern('donations:*:orgId:*')`

**Invalidation triggers**:
- Service methods call `invalidateListCache()` after mutations
- Pattern: `{entity}:{operation}:{orgId}:{params-hash}`

## Layer 2: In-Memory Cache (Server Fallback)

**Location**: `apps/api/src/infrastructure/cache/in-memory.ts`

- FIFO eviction at 10,000 entries
- Used when Redis is unavailable
- Same `CacheService` interface — transparent fallback

## Layer 3: TanStack Query (Client)

**Location**: `packages/api/src/hooks/`

- Client-side request caching via `@tanstack/react-query`
- `staleTime` tuned per query:
  - Dashboard layout: `Infinity` (manual invalidation only)
  - Lists (donors, events): 30 seconds
  - Detail views: 60 seconds
- Invalidation via `queryClient.invalidateQueries({ queryKey: [...] })`

**Invalidation patterns**:
- After mutation success, invalidate related query keys
- Example: Creating a donor invalidates `['donors', 'list']`
- Mutations use `onSuccess` callbacks to trigger invalidation

## Layer 4: LocalStorage (Client Persistence)

**Location**: `apps/web/src/providers/StreamsProvider.tsx`

- Stream/chat conversation history persisted to localStorage
- Sidebar collapse state in localStorage
- Dashboard layout cached locally (synced to API with 2s debounce)

## Cache Coherence

The system uses **eventual consistency**:

1. **Write path**: Mutation → DB write → cache invalidation → event publish
2. **Read path**: Check TanStack cache → if stale, fetch from API → API checks Redis → if miss, query DB

**Known gaps**:
- Multi-tab: TanStack Query doesn't sync across browser tabs (use `broadcastQueryClient` plugin if needed)
- Multi-user: If user A updates a donor, user B sees stale data until their `staleTime` expires
- Workaround: WebSocket-based invalidation via `SocketProvider` for real-time updates on critical entities
