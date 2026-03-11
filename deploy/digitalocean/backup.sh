#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Database Backup Script
# Runs via cron (daily at 2 AM). Retains 7 daily + 4 weekly backups.
# Optional: upload to DO Spaces (set DO_SPACES_* env vars).
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/donorlens}"
BACKUP_DIR="$APP_DIR/backups"
COMPOSE_FILE="$APP_DIR/docker-compose.yml"
DATE=$(date +%Y%m%d_%H%M%S)
DAY_OF_WEEK=$(date +%u)
BACKUP_FILE="$BACKUP_DIR/donorlens_${DATE}.sql.gz"

# Load env
set -a
source "$APP_DIR/.env"
set +a

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"

# ---- Dump database -----------------------------------------------------------
log "Starting database backup..."
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --clean --if-exists \
  | gzip > "$BACKUP_FILE"

BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
log "Backup created: $BACKUP_FILE ($BACKUP_SIZE)"

# ---- Copy to daily -----------------------------------------------------------
cp "$BACKUP_FILE" "$BACKUP_DIR/daily/"

# ---- Copy to weekly (on Sundays) --------------------------------------------
if [ "$DAY_OF_WEEK" -eq 7 ]; then
  cp "$BACKUP_FILE" "$BACKUP_DIR/weekly/"
  log "Weekly backup saved."
fi

# ---- Retention: 7 daily, 4 weekly -------------------------------------------
log "Cleaning old backups..."
find "$BACKUP_DIR/daily" -name "*.sql.gz" -mtime +7 -delete 2>/dev/null || true
find "$BACKUP_DIR/weekly" -name "*.sql.gz" -mtime +28 -delete 2>/dev/null || true
rm -f "$BACKUP_FILE"

# ---- Redis backup (trigger BGSAVE and copy RDB) ----------------------------
log "Backing up Redis..."
docker compose -f "$COMPOSE_FILE" exec -T redis redis-cli BGSAVE >/dev/null 2>&1 || true
sleep 2
docker compose -f "$COMPOSE_FILE" cp redis:/data/dump.rdb "$BACKUP_DIR/daily/redis_${DATE}.rdb" 2>/dev/null || log "Redis backup skipped (no dump.rdb)"

# ---- Optional: Upload to DO Spaces ------------------------------------------
if [ -n "${DO_SPACES_BUCKET:-}" ] && command -v aws &>/dev/null; then
  SPACES_ENDPOINT="${DO_SPACES_ENDPOINT:-https://nyc3.digitaloceanspaces.com}"
  S3_PATH="s3://$DO_SPACES_BUCKET/donorlens-backups/$(date +%Y/%m)/donorlens_${DATE}.sql.gz"

  log "Uploading to DO Spaces: $S3_PATH"
  aws s3 cp "$BACKUP_DIR/daily/$(basename "$BACKUP_FILE")" "$S3_PATH" \
    --endpoint-url "$SPACES_ENDPOINT" \
    --quiet

  log "Upload complete."
fi

log "Backup finished."
