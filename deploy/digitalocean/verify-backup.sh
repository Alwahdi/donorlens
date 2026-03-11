#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Backup Verification Script
# Restores the latest backup into a temp database to verify integrity.
# Run weekly via cron.
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/donorlens}"
COMPOSE_FILE="$APP_DIR/docker-compose.yml"
BACKUP_DIR="$APP_DIR/backups"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# Load env
set -a
source "$APP_DIR/.env"
set +a

VERIFY_DB="donorlens_verify_$$"
LATEST_BACKUP=$(ls -t "$BACKUP_DIR/daily/"*.sql.gz 2>/dev/null | head -1)

if [ -z "$LATEST_BACKUP" ]; then
  log "ERROR: No backups found to verify"
  exit 1
fi

log "Verifying backup: $LATEST_BACKUP"

cleanup() {
  log "Cleaning up verification database..."
  docker compose -f "$COMPOSE_FILE" exec -T postgres \
    psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS $VERIFY_DB;" 2>/dev/null || true
}
trap cleanup EXIT

# Create temp database
docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE $VERIFY_DB;" 2>/dev/null

# Restore into temp database
log "Restoring into temp database..."
gunzip -c "$LATEST_BACKUP" | docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$VERIFY_DB" --quiet 2>&1 | tail -3

# Run integrity checks
log "Running integrity checks..."
TABLES=$(docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$VERIFY_DB" -t -c \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE';")

CONTACTS=$(docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$VERIFY_DB" -t -c "SELECT COUNT(*) FROM contacts;" 2>/dev/null || echo "0")

DONATIONS=$(docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$VERIFY_DB" -t -c "SELECT COUNT(*) FROM donations;" 2>/dev/null || echo "0")

ORGS=$(docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$VERIFY_DB" -t -c "SELECT COUNT(*) FROM organizations;" 2>/dev/null || echo "0")

log "Verification results:"
log "  Tables:       $(echo "$TABLES" | tr -d ' ')"
log "  Contacts:     $(echo "$CONTACTS" | tr -d ' ')"
log "  Donations:    $(echo "$DONATIONS" | tr -d ' ')"
log "  Organizations: $(echo "$ORGS" | tr -d ' ')"

TABLE_COUNT=$(echo "$TABLES" | tr -d ' ')
if [ "$TABLE_COUNT" -lt 10 ]; then
  log "ERROR: Expected at least 10 tables, found $TABLE_COUNT"
  exit 1
fi

ORG_COUNT=$(echo "$ORGS" | tr -d ' ')
if [ "$ORG_COUNT" -lt 1 ]; then
  log "ERROR: No organizations found — backup may be empty or corrupt"
  exit 1
fi

# Verify Redis backup integrity (if exists)
LATEST_REDIS=$(ls -t "$BACKUP_DIR/daily/"*redis*.rdb.gz 2>/dev/null | head -1)
if [ -n "$LATEST_REDIS" ]; then
  log "Verifying Redis backup: $LATEST_REDIS"
  if gunzip -t "$LATEST_REDIS" 2>/dev/null; then
    log "Redis backup integrity verified."
  else
    log "WARNING: Redis backup integrity check failed."
  fi
fi

log "Backup verification PASSED"

# Push verification metric (for Prometheus alerting)
PUSHGATEWAY="${PUSHGATEWAY_URL:-}"
if [ -n "$PUSHGATEWAY" ]; then
  cat <<METRICS | curl -sf --data-binary @- "$PUSHGATEWAY/metrics/job/donorlens-backup-verify" || true
backup_verification_success 1
backup_verification_timestamp_seconds $(date +%s)
backup_verification_table_count $TABLE_COUNT
METRICS
  log "Pushed verification metrics to Pushgateway."
fi
