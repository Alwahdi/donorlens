# High Latency

**Alert:** `HighLatency` / `HighMedianLatency`
**Severity:** Warning
**Threshold:** p99 >5s for 10 minutes / p50 >1s for 10 minutes

## Symptoms

- Users reporting slow page loads or timeouts
- API request latency logged as warnings (>5s triggers server-side log)
- Dashboard and donor list pages loading slowly

## Diagnosis

### 1. Identify slow endpoints

```bash
ssh root@206.189.74.132

# Check API latency warnings
docker logs donorlens-api --since 15m 2>&1 | grep "latency" | sort -t'=' -k2 -rn | head -20

# Check metrics for per-route latency (if route labels exist)
curl -s http://localhost:4000/metrics | grep http_request_duration
```

### 2. Check PostgreSQL slow queries

```bash
# Currently running queries sorted by duration
docker exec donorlens-postgres psql -U donorlens -c "
SELECT pid, now() - query_start AS duration, state, left(query, 100) AS query
FROM pg_stat_activity
WHERE datname = 'donorlens'
  AND state = 'active'
ORDER BY query_start ASC;"

# Check if pg_stat_statements is available for historical slow queries
docker exec donorlens-postgres psql -U donorlens -c "
SELECT left(query, 80) AS query,
       calls,
       round(mean_exec_time::numeric, 2) AS avg_ms,
       round(max_exec_time::numeric, 2) AS max_ms,
       round(total_exec_time::numeric, 2) AS total_ms
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 15;" 2>/dev/null || echo "pg_stat_statements not enabled"
```

### 3. Check external service latency

```bash
# Stripe API
curl -w "Connect: %{time_connect}s\nTTFB: %{time_starttransfer}s\nTotal: %{time_total}s\n" \
  -o /dev/null -s https://api.stripe.com/v1

# Supabase
curl -w "Connect: %{time_connect}s\nTTFB: %{time_starttransfer}s\nTotal: %{time_total}s\n" \
  -o /dev/null -s ${SUPABASE_URL}/auth/v1/health

# SendGrid
curl -w "Connect: %{time_connect}s\nTTFB: %{time_starttransfer}s\nTotal: %{time_total}s\n" \
  -o /dev/null -s https://api.sendgrid.com/v3
```

### 4. Check system resources

```bash
# CPU and memory
docker stats --no-stream

# Disk I/O
iostat -x 1 3 2>/dev/null || echo "iostat not available"

# Check if swap is being used (causes slowdown)
free -h
```

### 5. Check Redis latency

```bash
docker exec donorlens-redis redis-cli --latency -c 10
docker exec donorlens-redis redis-cli info stats | grep -E "instantaneous_ops|keyspace_hits|keyspace_misses"
```

## Mitigation

### Add missing indexes

If slow queries involve full table scans on large tables:

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT relname, seq_scan, seq_tup_read, idx_scan
FROM pg_stat_user_tables
WHERE seq_scan > 100
ORDER BY seq_tup_read DESC
LIMIT 10;"
```

Create indexes for high-seq-scan tables as needed.

### Clear or warm Redis cache

```bash
# Check cache hit rate
docker exec donorlens-redis redis-cli info stats | grep keyspace

# If cache is cold after restart, key endpoints will be slow on first call
# Consider pre-warming critical caches:
curl -s http://localhost:4000/api/dashboard/stats > /dev/null
```

### Restart API if memory-related

High memory can cause GC pauses:

```bash
docker compose restart api
```

### Optimize hot queries

Common slow queries in DonorLens:
- Donor list with filters and aggregation: ensure indexes on `contacts(organization_id, donor_status)`
- Dashboard stats with date ranges: ensure indexes on `donations(organization_id, created_at)`
- Event attendee lists: ensure indexes on `event_attendees(event_id)`

### Reduce external service calls

- Verify Redis cache is working for Supabase JWKS (cached for auth token verification)
- Check if `cache.getOrSet` is being used for expensive operations
- Consider increasing cache TTLs temporarily

## Escalation

| Condition | Action |
|---|---|
| p99 >5s for 10 min | On-call investigates |
| p50 >1s for 10 min | On-call investigates |
| p99 >15s for 5 min | Notify engineering lead |
| External service confirmed down | Monitor their status page, consider circuit breaker |

## Recovery Verification

1. p99 latency drops below 2s
2. p50 latency drops below 200ms
3. No slow query warnings in API logs
4. Spot-check: donor list, dashboard, and donation creation respond within 1s
