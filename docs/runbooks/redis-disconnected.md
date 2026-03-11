# Redis Disconnected

**Alert:** `RedisDisconnected` / `RedisHighMemory`
**Severity:** Critical (disconnected) / Warning (high memory)
**Threshold:** Redis unreachable for 1 minute / memory >85%

## Impact

- Cache misses fall through to database (increased DB load and latency)
- Rate limiting may not function correctly
- In-memory fallback cache activates automatically (size-capped to 10,000 entries)
- Application continues to function but with degraded performance

## Diagnosis

### 1. Check Redis container health

```bash
ssh root@206.189.74.132

# Container status
docker compose ps redis
docker inspect donorlens-redis --format '{{.State.Status}} (restarts: {{.RestartCount}})'

# Recent logs
docker logs donorlens-redis --since 10m --tail 50
```

### 2. Check Redis connectivity

```bash
# Ping from host
docker exec donorlens-redis redis-cli ping

# If container is running but not responding, check from API container
docker exec donorlens-api node -e "
const net = require('net');
const s = net.connect(6379, 'redis', () => { console.log('connected'); s.end(); });
s.on('error', e => console.error(e.message));
"
```

### 3. Check Redis memory

```bash
docker exec donorlens-redis redis-cli info memory

# Key metrics to check:
# used_memory_human — current usage
# used_memory_peak_human — peak usage
# maxmemory_human — configured limit
# mem_fragmentation_ratio — should be close to 1.0
```

### 4. Check key count and distribution

```bash
docker exec donorlens-redis redis-cli info keyspace
docker exec donorlens-redis redis-cli dbsize

# Find large keys
docker exec donorlens-redis redis-cli --bigkeys --no-auth-warning 2>/dev/null
```

### 5. Check system resources

```bash
# Container resource usage
docker stats donorlens-redis --no-stream

# Check if OOM killed
docker inspect donorlens-redis --format '{{.State.OOMKilled}}'
dmesg | grep -i "oom\|redis" | tail -10
```

## Mitigation

### Restart Redis

```bash
ssh root@206.189.74.132
cd /opt/donorlens

docker compose restart redis

# Verify
docker exec donorlens-redis redis-cli ping
```

### If OOM — flush and restart

```bash
# Flush all keys (cache will rebuild)
docker exec donorlens-redis redis-cli FLUSHALL

# If container won't start, increase memory limit in docker-compose
# Under redis service:
#   deploy:
#     resources:
#       limits:
#         memory: 512M
docker compose up -d --force-recreate redis
```

### If data corruption — rebuild

```bash
cd /opt/donorlens

# Stop Redis
docker compose stop redis

# Remove Redis data volume
docker compose rm -f redis
docker volume rm donorlens_redis_data 2>/dev/null

# Start fresh
docker compose up -d redis

# Verify
docker exec donorlens-redis redis-cli ping
```

### Set memory policy if not configured

```bash
# Set maxmemory to 256MB with LRU eviction
docker exec donorlens-redis redis-cli CONFIG SET maxmemory 268435456
docker exec donorlens-redis redis-cli CONFIG SET maxmemory-policy allkeys-lru

# Persist config
docker exec donorlens-redis redis-cli CONFIG REWRITE
```

### Verify API reconnected

```bash
# API should auto-reconnect. Check logs:
docker logs donorlens-api --since 2m 2>&1 | grep -i redis

# Check health endpoint (includes Redis check)
curl -s http://localhost:4000/health/deep | jq .
```

## Prevention

- Set `maxmemory` and `maxmemory-policy allkeys-lru` in Redis config
- DonorLens uses Redis purely as a cache — no data loss on flush
- In-memory cache (10,000 entry cap) provides automatic fallback
- Monitor `redis_memory_used_bytes / redis_memory_max_bytes` to catch growth early

## Escalation

| Condition | Action |
|---|---|
| Redis down >1 min | On-call restarts Redis |
| Redis won't restart | Check OOM, disk space, increase resources |
| Memory >85% | Set eviction policy, investigate key growth |
| Repeated OOM kills | Increase memory limit or investigate cache patterns |

## Recovery Verification

1. `redis-cli ping` returns PONG
2. `/health/deep` returns 200 with Redis healthy
3. API logs show successful Redis reconnection
4. Cache hit rate returns to normal within 5-10 minutes
5. No elevated database load from cache misses
