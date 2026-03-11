# High Memory Usage

**Alert:** `HighMemoryUsage` / `HighMemoryUsageAPI`
**Severity:** Warning (system >90%) / Critical (API >1.4GB)
**Threshold:** System memory >90% for 5 minutes / API process >1.4GB for 2 minutes

## Impact

- OOM killer may terminate containers
- Increased GC pauses causing latency spikes
- Swap usage causes severe performance degradation
- Docker unable to start new containers

## Diagnosis

### 1. Check system-level memory

```bash
ssh root@206.189.74.132

# Overall memory usage
free -h

# Per-process memory usage (top consumers)
ps aux --sort=-%mem | head -15

# Check if swap is being used
swapon --show
vmstat 1 5
```

### 2. Check container memory usage

```bash
# Memory usage per container
docker stats --no-stream --format "table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}"

# Detailed memory info for the API container
docker inspect donorlens-api --format '{{.HostConfig.Memory}}'
```

### 3. Analyze Node.js heap (API container)

```bash
# Check V8 heap statistics via metrics
curl -s http://localhost:4000/metrics | grep -E "nodejs_heap|process_resident"

# Key metrics:
# nodejs_heap_size_used_bytes — actual heap usage
# nodejs_heap_size_total_bytes — allocated heap
# nodejs_external_memory_bytes — buffers, etc.
# process_resident_memory_bytes — total RSS
```

### 4. Check for memory leak indicators

```bash
# Watch memory over time (take readings 1 min apart)
for i in 1 2 3; do
  echo "--- Reading $i ---"
  curl -s http://localhost:4000/metrics | grep process_resident_memory_bytes
  sleep 60
done

# If memory consistently grows between readings, likely a leak
```

### 5. Check PostgreSQL memory

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT name, setting, unit
FROM pg_settings
WHERE name IN ('shared_buffers', 'work_mem', 'maintenance_work_mem', 'effective_cache_size');"

# Check PostgreSQL connection count (each connection uses memory)
docker exec donorlens-postgres psql -U donorlens -c "
SELECT count(*) AS total_connections,
       count(*) FILTER (WHERE state = 'active') AS active,
       count(*) FILTER (WHERE state = 'idle') AS idle
FROM pg_stat_activity
WHERE datname = 'donorlens';"
```

### 6. Check Redis memory

```bash
docker exec donorlens-redis redis-cli info memory | grep -E "used_memory_human|maxmemory_human|mem_fragmentation"
```

## Mitigation

### Restart the API container

Quickest fix for memory growth — the in-memory cache (10,000 entry cap) rebuilds automatically:

```bash
ssh root@206.189.74.132
cd /opt/donorlens

docker compose restart api

# Verify memory dropped
sleep 5
docker stats donorlens-api --no-stream
```

### Set container memory limits

If not already set in `docker-compose.prod.yml`:

```bash
# Add memory limits to prevent OOM from affecting other containers
# Under each service:
#   deploy:
#     resources:
#       limits:
#         memory: 2G    # API
#       reservations:
#         memory: 512M

docker compose up -d --force-recreate api
```

### Reduce Node.js heap size

```bash
# Set max old space size in .env
# NODE_OPTIONS=--max-old-space-size=1536

# Then recreate the API container
docker compose up -d --force-recreate api
```

### Take a heap snapshot for analysis

```bash
# Send SIGUSR2 to Node.js to generate a heap snapshot (if --heapsnapshot-signal is set)
docker exec donorlens-api kill -USR2 1

# Or use the V8 inspector:
# 1. Start API with --inspect flag
# 2. Connect Chrome DevTools to take heap snapshots
# 3. Compare snapshots to find leaked objects

# Alternative: generate heap dump programmatically
docker exec donorlens-api node -e "
const v8 = require('v8');
const fs = require('fs');
const snap = v8.writeHeapSnapshot();
console.log('Heap snapshot written to:', snap);
"
```

### Kill memory-hungry processes

```bash
# If non-essential processes are consuming memory
docker compose stop web  # Stop Next.js if API is priority

# If PostgreSQL connections are excessive, reduce pool
# Edit .env: DB_POOL_MAX=5
docker compose up -d --force-recreate api
```

### Emergency: free system memory

```bash
# Drop page cache (safe, does not affect running processes)
sync && echo 3 > /proc/sys/vm/drop_caches

# If swap is filling up, restart the heaviest container
docker stats --no-stream --format "{{.Name}} {{.MemPerc}}" | sort -k2 -rn | head -5
docker compose restart $(docker stats --no-stream --format "{{.Name}} {{.MemPerc}}" | sort -k2 -rn | head -1 | awk '{print $1}')
```

## Common Memory Leak Sources in DonorLens

1. **Unclosed database connections** — Check `db_pool_active` metric; leaking connections hold memory
2. **Large query results not streamed** — Donor list or event attendee queries returning full datasets
3. **In-memory cache growth** — Capped at 10,000 entries with FIFO eviction, but check actual size
4. **Event listeners not cleaned up** — Redis pub/sub or WebSocket connections accumulating
5. **Large webhook payloads** — Stripe events with expanded objects stored in memory

## Prevention

- Set container memory limits in Docker Compose
- Use `--max-old-space-size` to cap V8 heap
- Monitor `process_resident_memory_bytes` trend over days
- In-memory cache is already size-capped (10,000 entries)
- Database pool configuration bounds connection memory usage

## Escalation

| Condition | Action |
|---|---|
| System >90% for 5 min | On-call investigates |
| API >1.4GB for 2 min | Restart API container |
| OOM kills occurring | Set memory limits, investigate leak |
| Memory grows steadily post-restart | Take heap snapshots, file bug |
| Multiple containers OOM | Consider server upgrade (DigitalOcean resize) |

## Recovery Verification

1. `free -h` shows reasonable available memory (>1GB free)
2. API container memory usage below 800MB
3. No swap usage (`swapon --show` empty or minimal)
4. p99 latency returns to normal (GC pauses resolved)
5. Health check at `/health/ready` returns 200
6. Alert resolves in Prometheus
