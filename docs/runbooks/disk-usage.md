# Disk Usage High

**Alert:** `DiskUsageHigh` / `DiskUsageCritical`
**Severity:** Warning (>85%) / Critical (>95%)
**Threshold:** <15% free disk space for 10 minutes / <5% for 5 minutes

## Symptoms

- Docker containers failing to start or write logs
- PostgreSQL refusing writes (`PANIC: could not write to file`)
- Nginx log rotation failing
- API returning 500 errors on file-dependent operations

## Diagnosis

### 1. Check overall disk usage

```bash
ssh root@206.189.74.132

df -h /
du -sh /opt/donorlens/*
du -sh /var/lib/docker/*
```

### 2. Check Docker disk usage

```bash
docker system df
docker system df -v

# Check individual container log sizes
for c in $(docker ps --format '{{.Names}}'); do
  echo "$c: $(docker inspect $c --format '{{.LogPath}}' | xargs ls -lh 2>/dev/null | awk '{print $5}')"
done
```

### 3. Check PostgreSQL data size

```bash
docker exec donorlens-postgres psql -U donorlens -c "
SELECT pg_size_pretty(pg_database_size('donorlens')) AS db_size;"

# Per-table sizes
docker exec donorlens-postgres psql -U donorlens -c "
SELECT relname,
       pg_size_pretty(pg_total_relation_size(oid)) AS total,
       pg_size_pretty(pg_relation_size(oid)) AS data,
       pg_size_pretty(pg_indexes_size(oid)) AS indexes
FROM pg_class
WHERE relkind = 'r' AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
ORDER BY pg_total_relation_size(oid) DESC
LIMIT 15;"
```

### 4. Check for large log files

```bash
find /var/log -type f -size +100M -exec ls -lh {} \;
find /opt/donorlens -name "*.log" -size +50M -exec ls -lh {} \;

# Check Nginx logs
ls -lh /opt/donorlens/nginx/logs/ 2>/dev/null
```

### 5. Check for temp files and old backups

```bash
find /tmp -type f -size +10M -exec ls -lh {} \;
ls -lh /opt/donorlens/backups/ 2>/dev/null
```

## Mitigation

### Clean Docker resources

```bash
ssh root@206.189.74.132

# Remove unused images, containers, networks, and build cache
docker system prune -f

# Remove dangling images
docker image prune -f

# Remove unused volumes (CAUTION: verify no data volumes are orphaned)
docker volume ls -f dangling=true
docker volume prune -f
```

### Truncate container logs

```bash
# Truncate logs for all containers
for c in $(docker ps --format '{{.Names}}'); do
  truncate -s 0 $(docker inspect $c --format '{{.LogPath}}')
done

# Add log rotation to docker-compose to prevent recurrence:
# logging:
#   driver: "json-file"
#   options:
#     max-size: "50m"
#     max-file: "3"
```

### Clean old backups

```bash
cd /opt/donorlens

# List backups sorted by date
ls -lt backups/ 2>/dev/null

# Keep last 7 days of backups, remove older ones
find /opt/donorlens/backups -type f -mtime +7 -delete
```

### VACUUM PostgreSQL to reclaim space

```bash
# Identify bloated tables
docker exec donorlens-postgres psql -U donorlens -c "
SELECT relname, n_dead_tup, n_live_tup,
       round(n_dead_tup::numeric / GREATEST(n_live_tup, 1) * 100, 2) AS dead_pct
FROM pg_stat_user_tables
WHERE n_dead_tup > 1000
ORDER BY n_dead_tup DESC
LIMIT 10;"

# Non-blocking VACUUM (safe during traffic)
docker exec donorlens-postgres psql -U donorlens -c "VACUUM ANALYZE;"

# VACUUM FULL for severe bloat (blocks writes — do during low traffic)
docker exec donorlens-postgres psql -U donorlens -c "VACUUM FULL contacts;"
```

### Rotate Nginx logs

```bash
# Manually rotate
cd /opt/donorlens
mv nginx/logs/access.log nginx/logs/access.log.old
mv nginx/logs/error.log nginx/logs/error.log.old
docker exec donorlens-nginx nginx -s reopen
gzip nginx/logs/*.old
```

### Emergency: free space immediately

```bash
# If <2% free, prioritize in this order:
# 1. Docker logs (usually largest)
for c in $(docker ps --format '{{.Names}}'); do
  truncate -s 0 $(docker inspect $c --format '{{.LogPath}}')
done

# 2. Old Docker images
docker image prune -a -f --filter "until=72h"

# 3. Temp files
rm -rf /tmp/donorlens-* 2>/dev/null

# Verify space recovered
df -h /
```

## Prevention

- Configure Docker log rotation in `docker-compose.prod.yml` (`max-size: 50m`, `max-file: 3`)
- Schedule daily backup cleanup: keep 7 daily, 4 weekly, 3 monthly
- Set `log_rotation_age = 1d` and `log_rotation_size = 100MB` in PostgreSQL
- Set up autovacuum tuning: `autovacuum_vacuum_scale_factor = 0.05`
- Monitor with `DiskUsageHigh` alert at 85% to catch early

## Escalation

| Condition | Action |
|---|---|
| >85% used for >10 min | On-call investigates and cleans |
| >95% used | Immediate cleanup required |
| >98% used | Emergency: truncate logs, prune Docker |
| PostgreSQL refusing writes | Kill non-essential containers, VACUUM, consider volume resize |

## Recovery Verification

1. `df -h /` shows >20% free space
2. Docker containers running normally
3. PostgreSQL accepting writes
4. Nginx serving requests
5. Alert resolves in Prometheus
