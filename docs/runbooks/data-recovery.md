# Data Recovery Runbook

**Severity:** P1 (Critical)
**Service:** PostgreSQL + Redis
**Server:** 206.189.74.132 (`/opt/donorlens/`)

---

## 1. Assess the Situation

Before restoring, determine what happened and what data is affected.

```bash
ssh root@206.189.74.132

# Check database accessibility
docker compose exec postgres psql -U donorlens -c "SELECT 1;"

# Check table integrity
docker compose exec postgres psql -U donorlens -c "
  SELECT schemaname, relname, n_live_tup
  FROM pg_stat_user_tables
  ORDER BY n_live_tup DESC LIMIT 20;"

# Check for recent writes (if DB is accessible)
docker compose exec postgres psql -U donorlens -c "
  SELECT 'contacts' AS entity, COUNT(*) FROM contacts
  UNION ALL SELECT 'donations', COUNT(*) FROM donations
  UNION ALL SELECT 'organizations', COUNT(*) FROM organizations
  UNION ALL SELECT 'campaigns', COUNT(*) FROM campaigns;"
```

## 2. Choose the Right Backup

```bash
# List available local backups (most recent first)
ls -lht /opt/donorlens/backups/daily/
ls -lht /opt/donorlens/backups/weekly/

# List S3 backups (if configured)
aws s3 ls s3://$S3_BACKUP_BUCKET/daily/ --endpoint-url $S3_ENDPOINT | sort -r | head -10
```

**Decision matrix:**

| Scenario | Backup to use |
|----------|--------------|
| Bad deploy / migration failure | `backups/pre-deploy-*.sql.gz` (most recent) |
| Data corruption found today | `backups/daily/` from yesterday |
| Corruption found late | `backups/weekly/` from before corruption date |
| All local backups affected | S3 backup from before corruption |

## 3. Restore from Backup

### Option A: Local backup

```bash
cd /opt/donorlens
./restore.sh backups/daily/donorlens_YYYYMMDD_HHMMSS.sql.gz
```

The restore script will:
1. Create a safety backup of current state
2. Stop the API and web services
3. Drop and recreate the database
4. Restore from the backup file
5. Run any pending migrations
6. Flush Redis cache
7. Restart all services
8. Run health checks

### Option B: S3 backup

```bash
cd /opt/donorlens
./restore.sh --from-s3 daily/donorlens_YYYYMMDD_HHMMSS.sql.gz
```

### Option C: Manual restore (if scripts fail)

```bash
cd /opt/donorlens

# Stop application
docker compose stop api web

# Create safety backup first
docker compose exec -T postgres pg_dump -U donorlens -Fc donorlens > backups/pre-restore-$(date +%Y%m%d_%H%M%S).dump

# Drop and recreate
docker compose exec -T postgres psql -U donorlens -d postgres -c "
  SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'donorlens' AND pid <> pg_backend_pid();"
docker compose exec -T postgres psql -U donorlens -d postgres -c "DROP DATABASE donorlens;"
docker compose exec -T postgres psql -U donorlens -d postgres -c "CREATE DATABASE donorlens OWNER donorlens;"

# Restore
gunzip -c backups/daily/donorlens_YYYYMMDD_HHMMSS.sql.gz | docker compose exec -T postgres psql -U donorlens -d donorlens --quiet

# Restart
docker compose up -d api web
```

## 4. Post-Restore Verification

**Run immediately after restore:**

```bash
# 1. Verify table counts match expectations
docker compose exec -T postgres psql -U donorlens -c "
  SELECT 'organizations' AS t, COUNT(*) FROM organizations
  UNION ALL SELECT 'contacts', COUNT(*) FROM contacts
  UNION ALL SELECT 'donations', COUNT(*) FROM donations
  UNION ALL SELECT 'campaigns', COUNT(*) FROM campaigns
  UNION ALL SELECT 'events', COUNT(*) FROM events
  UNION ALL SELECT 'webhook_endpoints', COUNT(*) FROM webhook_endpoints;"

# 2. Verify latest records (check for data gap)
docker compose exec -T postgres psql -U donorlens -c "
  SELECT 'last_contact' AS metric, MAX(created_at)::text AS value FROM contacts
  UNION ALL SELECT 'last_donation', MAX(created_at)::text FROM donations
  UNION ALL SELECT 'last_audit', MAX(created_at)::text FROM audit_log;"

# 3. Check for orphaned references
docker compose exec -T postgres psql -U donorlens -c "
  SELECT COUNT(*) AS orphaned_donations
  FROM donations d
  LEFT JOIN contacts c ON c.id = d.contact_id
  WHERE c.id IS NULL;"

# 4. Verify health endpoints
curl -sf http://localhost:3001/health/ready | jq .
curl -sf http://localhost:3000/ -o /dev/null && echo "Web OK" || echo "Web FAIL"
```

## 5. Cache Invalidation

After restore, Redis cache may contain stale data.

```bash
# Flush entire Redis cache
docker compose exec redis redis-cli FLUSHALL

# Verify Redis is responding
docker compose exec redis redis-cli PING
```

The application uses in-memory cache (LRU, 10K entries) that auto-expires. No action needed — it will repopulate on next request.

## 6. Notify Stakeholders

After restore:
1. Calculate the **data gap** — time between backup timestamp and incident
2. Identify **affected records** — any data created/modified in that window is lost
3. Notify org admins if their data was affected
4. File an incident report using `/docs/incident-template.md`

## 7. Stripe Reconciliation

If donations were lost between backup and incident:

```bash
# List recent Stripe charges not in our database
# Compare Stripe dashboard vs restored donations table
docker compose exec -T postgres psql -U donorlens -c "
  SELECT MAX(created_at) AS last_donation FROM donations;"
```

Check Stripe Dashboard for any payments after that timestamp. These can be manually reconciled or re-synced via the Stripe webhook replay feature.

## 8. Prevent Recurrence

- Review what caused the data loss
- Check if backup frequency is sufficient (currently: daily at 2 AM)
- Consider enabling PostgreSQL WAL archiving for point-in-time recovery
- Verify S3 backups are configured and uploading successfully
- Run `verify-backup.sh` to confirm backup integrity

---

## Emergency Contacts

| Role | Action |
|------|--------|
| On-call engineer | Execute restore, verify data |
| Platform admin | Communicate to affected orgs |
| Stripe admin | Reconcile payment discrepancies |
