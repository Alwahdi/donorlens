#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Automated Backup Script
# Run via cron: 0 2 * * * /opt/donorlens/backup.sh >> /var/log/donorlens-backup.log 2>&1
# Retains 7 daily + 4 weekly backups locally. Uploads to S3 if configured.
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/donorlens}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
COMPOSE_FILE="$APP_DIR/docker-compose.yml"
S3_BUCKET="${S3_BACKUP_BUCKET:-}"
DATE=$(date +%Y%m%d_%H%M%S)
DAY_OF_WEEK=$(date +%u)
DB_BACKUP="donorlens_db_${DATE}.sql.gz"
REDIS_BACKUP="donorlens_redis_${DATE}.rdb.gz"

# Load env
if [ -f "$APP_DIR/.env" ]; then
  set -a
  source "$APP_DIR/.env"
  set +a
fi

DB_USER="${POSTGRES_USER:-donorlens}"
DB_NAME="${POSTGRES_DB:-donorlens}"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"

log "Starting backup..."

# ── 1. PostgreSQL backup ────────────────────────────────────────────────────
log "Backing up PostgreSQL..."
if docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --clean --if-exists 2>/dev/null \
  | gzip > "$BACKUP_DIR/$DB_BACKUP"; then
  log "PostgreSQL backup created: $DB_BACKUP ($(du -h "$BACKUP_DIR/$DB_BACKUP" | cut -f1))"
else
  log "ERROR: PostgreSQL backup failed!"
  exit 1
fi

# ── 2. Redis backup (trigger BGSAVE then copy) ──────────────────────────────
log "Backing up Redis..."
if docker compose -f "$COMPOSE_FILE" exec -T redis redis-cli BGSAVE >/dev/null 2>&1; then
  sleep 2
  if docker compose -f "$COMPOSE_FILE" exec -T redis cat /data/dump.rdb 2>/dev/null \
    | gzip > "$BACKUP_DIR/$REDIS_BACKUP"; then
    log "Redis backup created: $REDIS_BACKUP ($(du -h "$BACKUP_DIR/$REDIS_BACKUP" | cut -f1))"
  else
    log "WARNING: Redis backup copy failed. Continuing..."
    rm -f "$BACKUP_DIR/$REDIS_BACKUP"
  fi
else
  log "WARNING: Redis BGSAVE failed. Continuing..."
fi

# ── 3. Verify backup integrity ─────────────────────────────────────────────
log "Verifying backup integrity..."
if gunzip -t "$BACKUP_DIR/$DB_BACKUP"; then
  log "DB backup integrity verified."
else
  log "ERROR: DB backup integrity check failed!"
  exit 1
fi

# ── 4. Organize into daily/weekly ──────────────────────────────────────────
cp "$BACKUP_DIR/$DB_BACKUP" "$BACKUP_DIR/daily/"
[ -f "$BACKUP_DIR/$REDIS_BACKUP" ] && cp "$BACKUP_DIR/$REDIS_BACKUP" "$BACKUP_DIR/daily/"

if [ "$DAY_OF_WEEK" -eq 7 ]; then
  cp "$BACKUP_DIR/$DB_BACKUP" "$BACKUP_DIR/weekly/"
  [ -f "$BACKUP_DIR/$REDIS_BACKUP" ] && cp "$BACKUP_DIR/$REDIS_BACKUP" "$BACKUP_DIR/weekly/"
  log "Weekly backup saved."
fi

# Remove top-level copies (kept in daily/weekly)
rm -f "$BACKUP_DIR/$DB_BACKUP" "$BACKUP_DIR/$REDIS_BACKUP"

# ── 5. Upload to S3 (if configured) ───────────────────────────────────────
if command -v aws &>/dev/null && [ -n "$S3_BUCKET" ]; then
  S3_PREFIX="s3://$S3_BUCKET/$(date +%Y/%m)"
  log "Uploading to S3 ($S3_PREFIX)..."

  SPACES_ENDPOINT="${DO_SPACES_ENDPOINT:-}"
  S3_EXTRA_ARGS=""
  [ -n "$SPACES_ENDPOINT" ] && S3_EXTRA_ARGS="--endpoint-url $SPACES_ENDPOINT"

  if aws s3 cp "$BACKUP_DIR/daily/$DB_BACKUP" "$S3_PREFIX/db/$DB_BACKUP" \
    --sse AES256 $S3_EXTRA_ARGS --quiet 2>/dev/null; then
    log "DB backup uploaded to S3."
  else
    log "WARNING: DB backup S3 upload failed."
  fi

  if [ -f "$BACKUP_DIR/daily/$REDIS_BACKUP" ]; then
    if aws s3 cp "$BACKUP_DIR/daily/$REDIS_BACKUP" "$S3_PREFIX/redis/$REDIS_BACKUP" \
      --sse AES256 $S3_EXTRA_ARGS --quiet 2>/dev/null; then
      log "Redis backup uploaded to S3."
    else
      log "WARNING: Redis backup S3 upload failed."
    fi
  fi
else
  log "S3 upload skipped (AWS CLI not available or S3_BACKUP_BUCKET not set)."
fi

# ── 6. Retention: 7 daily, 4 weekly ───────────────────────────────────────
log "Cleaning old backups..."
find "$BACKUP_DIR/daily" -name "donorlens_*" -mtime +7 -delete 2>/dev/null || true
find "$BACKUP_DIR/weekly" -name "donorlens_*" -mtime +28 -delete 2>/dev/null || true

# ── 7. Summary ────────────────────────────────────────────────────────────
DAILY_COUNT=$(find "$BACKUP_DIR/daily" -name "donorlens_db_*.sql.gz" 2>/dev/null | wc -l)
WEEKLY_COUNT=$(find "$BACKUP_DIR/weekly" -name "donorlens_db_*.sql.gz" 2>/dev/null | wc -l)
TOTAL_SIZE=$(du -sh "$BACKUP_DIR" 2>/dev/null | cut -f1)
log "Backup complete. Daily: $DAILY_COUNT, Weekly: $WEEKLY_COUNT, Total size: $TOTAL_SIZE"

# ── 8. Push success metric (for Prometheus alerting) ─────────────────────
PUSHGATEWAY="${PUSHGATEWAY_URL:-}"
if [ -n "$PUSHGATEWAY" ]; then
  cat <<METRICS | curl -sf --data-binary @- "$PUSHGATEWAY/metrics/job/donorlens-backup" || true
backup_last_success_timestamp_seconds $(date +%s)
backup_daily_count $DAILY_COUNT
backup_weekly_count $WEEKLY_COUNT
METRICS
  log "Pushed backup metrics to Pushgateway."
fi
