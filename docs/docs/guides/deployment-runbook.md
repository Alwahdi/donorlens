# Deployment Runbook

## Overview

DonorLens v2 is deployed to DigitalOcean via Docker Compose, triggered by GitHub Actions CI/CD.

## Architecture

```
GitHub → GHCR (Container Registry) → DigitalOcean Droplet
                                       ├── Nginx (reverse proxy)
                                       ├── API (Fastify, port 3001)
                                       ├── Web (Next.js, port 3000)
                                       ├── PostgreSQL 16 (port 5432)
                                       └── Redis 7 (port 6379)
```

## Deployment Flow

1. Push to `main` → triggers `.github/workflows/deploy.yml`
2. Build & push Docker images to GHCR
3. Trivy security scan on built images
4. SSH into production → run `deploy.sh`
5. `deploy.sh`:
   - Saves current image tags for rollback
   - Pulls latest images
   - **Creates pg_dump backup** (pre-migration safety)
   - Runs database migrations
   - Restarts API + Web containers
   - Runs health checks (30 retries × 5s interval)
   - Prunes old images

## Pre-Deploy Checklist

- [ ] All CI checks pass (lint, typecheck, test, security audit)
- [ ] Trivy scan passes (no CRITICAL/HIGH CVEs)
- [ ] Production environment approval granted
- [ ] Database migration reviewed (if any)
- [ ] Feature flags configured (if applicable)

## Rollback Procedure

```bash
ssh root@206.189.74.132
cd /opt/donorlens
bash deploy.sh --rollback
```

This restores the previous Docker image tags saved in `.previous-images`.

**Database rollback** (if migration caused issues):
```bash
# Find the latest backup
ls -lt /opt/donorlens/backups/

# Restore from backup
gunzip -c /opt/donorlens/backups/pre-deploy-YYYYMMDD_HHMMSS.sql.gz | \
  docker compose exec -T postgres psql -U donorlens donorlens
```

## Health Checks

| Endpoint | Purpose | Expected |
|----------|---------|----------|
| `GET /health/live` | Liveness probe | 200 |
| `GET /health/ready` | Readiness probe | 200 |
| `GET /` (web) | Frontend alive | 200 |

## Environment Variables

Critical env vars are stored in `/opt/donorlens/.env`. After changes:
```bash
# IMPORTANT: restart does NOT reload .env
docker compose up -d --force-recreate api web
```

## Incident Response

1. **API down**: Check `docker compose logs api --tail 100`
2. **DB connection errors**: Check pool health via `/health/ready`
3. **High latency**: Check request latency logs (>5s triggers warning)
4. **Memory pressure**: Check `docker stats` — API has resource limits
5. **Migration failure**: Deploy script auto-aborts, prints restore command

## Monitoring

- Sentry: Error tracking (when `SENTRY_DSN` is set)
- Pino logs: Structured JSON logging to stdout
- OpenTelemetry: Distributed tracing (when `OTEL_EXPORTER_OTLP_ENDPOINT` is set)
- Circuit breakers: Auto-trip on Anthropic/SendGrid/Stripe failures
