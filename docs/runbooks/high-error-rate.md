# High Error Rate

**Alert:** `HighErrorRate`
**Severity:** Critical
**Threshold:** >5% of HTTP requests returning 5xx for 5 minutes

## Symptoms

- Users reporting errors or failed actions
- Elevated Sentry error volume
- Slack `#alerts-critical` notification

## Diagnosis

### 1. Check Sentry for error patterns

Open [Sentry Issues](https://sentry.io/organizations/donorlens/issues/) and look for:
- Spike in new or recurring issues
- Common error type (e.g., database timeout, null reference, auth failure)
- Affected routes/endpoints

### 2. Check recent deployments

```bash
ssh root@206.189.74.132

# Check deployment history
cat /opt/donorlens/deploy.log | tail -20

# Check currently running image tags
cd /opt/donorlens
docker compose ps
docker inspect donorlens-api | jq '.[0].Config.Image'

# Check container restart count
docker inspect donorlens-api | jq '.[0].RestartCount'
```

### 3. Check API logs

```bash
ssh root@206.189.74.132

# Recent error logs
docker logs donorlens-api --since 10m 2>&1 | grep -i error | tail -50

# Check for stack traces
docker logs donorlens-api --since 10m 2>&1 | grep -A 5 "Error:"
```

### 4. Check database health

```bash
# Connection to DB
docker exec donorlens-postgres psql -U donorlens -c "SELECT count(*) FROM pg_stat_activity;"

# Check for locks
docker exec donorlens-postgres psql -U donorlens -c "
SELECT pid, state, query, wait_event_type
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY query_start;"
```

### 5. Check Redis health

```bash
docker exec donorlens-redis redis-cli ping
docker exec donorlens-redis redis-cli info memory | grep used_memory_human
```

## Mitigation

### If caused by a recent deployment — Rollback

```bash
ssh root@206.189.74.132
cd /opt/donorlens

# Find previous image tag
docker images ghcr.io/your-org/donorlens-api --format '{{.Tag}}' | head -5

# Update compose file to previous tag, then:
docker compose up -d --force-recreate api

# Verify
curl -s http://localhost:4000/health/ready
```

### If caused by database issues

See [Database Pool Exhausted Runbook](./database-pool-exhausted.md).

### If caused by external service (Stripe, Supabase, SendGrid)

1. Check status pages for the affected service
2. If the external service is down, consider enabling circuit breakers or degraded mode
3. Monitor for automatic recovery

### If caused by traffic spike

```bash
# Check current request rate
docker logs donorlens-api --since 5m 2>&1 | wc -l

# Check for suspicious patterns (DDoS, bot traffic)
docker logs donorlens-api --since 5m 2>&1 | grep "rate-limit" | wc -l
```

If legitimate traffic spike, consider:
- Increasing container resources in docker-compose
- Enabling aggressive rate limiting temporarily

## Escalation

| Time elapsed | Action |
|---|---|
| 5 min | On-call engineer investigates |
| 15 min | Notify engineering lead |
| 30 min | Incident call if unresolved |
| 1 hr | Notify stakeholders, consider status page update |

## Recovery Verification

1. Error rate drops below 1% on Prometheus/Grafana
2. Health check at `/health/ready` returns 200
3. Sentry error volume returns to baseline
4. Spot-check critical user flows (login, donation creation)
