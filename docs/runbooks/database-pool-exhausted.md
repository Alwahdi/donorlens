# Database Pool Exhausted

**Alert:** `DatabasePoolExhausted` / `DatabasePoolUtilizationHigh` / `DatabaseCircuitBreakerOpen`
**Severity:** Critical (pool exhausted, circuit breaker) / Warning (high utilization)
**Threshold:** >5 queries waiting for a connection for 2 minutes

## Symptoms

- API requests timing out or returning 503
- `db_pool_waiting` metric elevated
- Circuit breaker state changing to OPEN (5 consecutive DB errors)
- Slow query warnings in API logs (>5s)

## Diagnosis

### 1. Check pool metrics

```bash
ssh root@206.189.74.132

# Check API logs for pool warnings
docker logs donorlens-api --since 10m 2>&1 | grep -i "pool\|circuit\|degraded"

# Check current pool state via metrics
curl -s http://localhost:4000/metrics | grep db_pool
```

### 2. Check active database connections

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT state, count(*)
FROM pg_stat_activity
WHERE datname = 'donorlens'
GROUP BY state;"
```

### 3. Check for long-running transactions

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT pid, now() - xact_start AS duration, state, query
FROM pg_stat_activity
WHERE datname = 'donorlens'
  AND state != 'idle'
  AND xact_start IS NOT NULL
ORDER BY xact_start ASC
LIMIT 20;"
```

### 4. Check for lock contention

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT blocked.pid AS blocked_pid,
       blocked.query AS blocked_query,
       blocking.pid AS blocking_pid,
       blocking.query AS blocking_query
FROM pg_catalog.pg_locks bl
JOIN pg_stat_activity blocked ON bl.pid = blocked.pid
JOIN pg_catalog.pg_locks kl ON bl.locktype = kl.locktype
  AND bl.relation = kl.relation
  AND bl.pid != kl.pid
JOIN pg_stat_activity blocking ON kl.pid = blocking.pid
WHERE NOT bl.granted;"
```

### 5. Check for table bloat

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT relname, n_dead_tup, n_live_tup,
       round(n_dead_tup::numeric / GREATEST(n_live_tup, 1) * 100, 2) AS dead_pct
FROM pg_stat_user_tables
WHERE n_dead_tup > 1000
ORDER BY n_dead_tup DESC
LIMIT 10;"
```

## Mitigation

### Kill idle-in-transaction connections

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = 'donorlens'
  AND state = 'idle in transaction'
  AND xact_start < now() - interval '5 minutes';"
```

### Kill specific long-running queries

```bash
# Graceful cancel (query only)
docker exec donorlens-postgres psql -U donorlens -c "SELECT pg_cancel_backend(<PID>);"

# Force terminate (entire connection)
docker exec donorlens-postgres psql -U donorlens -c "SELECT pg_terminate_backend(<PID>);"
```

### Increase pool size temporarily

```bash
ssh root@206.189.74.132
cd /opt/donorlens

# Edit .env to increase pool
# DB_POOL_MIN=5   (default: 2)
# DB_POOL_MAX=30  (default: 10)
vi .env

# Restart API with new config (must recreate, not just restart)
docker compose up -d --force-recreate api
```

### Restart API to reset circuit breaker

```bash
docker compose restart api

# Verify circuit breaker reset
curl -s http://localhost:4000/metrics | grep db_circuit
curl -s http://localhost:4000/health/ready
```

### Run VACUUM if table bloat is high

```bash
# Non-blocking VACUUM for a specific table
docker exec donorlens-postgres psql -U donorlens -c "VACUUM ANALYZE contacts;"

# Full vacuum (blocks writes, use during low traffic)
docker exec donorlens-postgres psql -U donorlens -c "VACUUM FULL contacts;"
```

## Prevention

- Pool configuration is env-driven: `DB_POOL_MIN`, `DB_POOL_MAX`, `DB_IDLE_TIMEOUT_MS`, `DB_CONNECTION_TIMEOUT_MS`
- Circuit breaker triggers after 5 consecutive errors (auto-recovers on next successful query)
- `idle_in_transaction_session_timeout` should be set in PostgreSQL config (recommended: 30s)
- Add `statement_timeout` for long queries (recommended: 30s)

## Escalation

| Condition | Action |
|---|---|
| Pool at >85% for >10 min | On-call investigates |
| Pool exhausted (waiting > 5) | Immediate mitigation required |
| Circuit breaker OPEN | Restart API, check DB health |
| Data corruption suspected | Escalate to DBA, do NOT run VACUUM FULL |

## Recovery Verification

1. `db_pool_waiting` drops to 0
2. `db_pool_active / db_pool_size` below 0.7
3. Circuit breaker state returns to CLOSED (0)
4. `/health/deep` returns 200
5. No active lock contention
