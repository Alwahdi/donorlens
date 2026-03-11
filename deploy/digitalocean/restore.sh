#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Database Restore Script
# Usage: ./restore.sh <backup_file.sql.gz>
#        ./restore.sh --from-s3 <s3_key>
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/donorlens}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
COMPOSE_FILE="$APP_DIR/docker-compose.yml"
S3_BUCKET="${S3_BACKUP_BUCKET:-}"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# Load env
if [ -f "$APP_DIR/.env" ]; then
  set -a
  source "$APP_DIR/.env"
  set +a
fi

DB_USER="${POSTGRES_USER:-donorlens}"
DB_NAME="${POSTGRES_DB:-donorlens}"

# ── Help / list backups ─────────────────────────────────────────────────────
if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup_file.sql.gz>"
  echo "       $0 --from-s3 <s3_key>"
  echo ""
  echo "Available local backups:"
  echo "  Daily:"
  ls -lh "$BACKUP_DIR/daily/"donorlens_db_*.sql.gz 2>/dev/null || echo "    (none)"
  echo "  Weekly:"
  ls -lh "$BACKUP_DIR/weekly/"donorlens_db_*.sql.gz 2>/dev/null || echo "    (none)"
  echo ""
  if command -v aws &>/dev/null && [ -n "$S3_BUCKET" ]; then
    echo "Recent S3 backups:"
    SPACES_ENDPOINT="${DO_SPACES_ENDPOINT:-}"
    S3_EXTRA_ARGS=""
    [ -n "$SPACES_ENDPOINT" ] && S3_EXTRA_ARGS="--endpoint-url $SPACES_ENDPOINT"
    aws s3 ls "s3://$S3_BUCKET/" --recursive --human-readable $S3_EXTRA_ARGS 2>/dev/null \
      | grep "donorlens_db_" | tail -10 || echo "  Could not list S3 backups"
  fi
  exit 1
fi

# ── Download from S3 if requested ──────────────────────────────────────────
BACKUP_FILE="${1:-}"
if [ "$BACKUP_FILE" = "--from-s3" ]; then
  S3_KEY="${2:-}"
  if [ -z "$S3_KEY" ]; then
    echo "ERROR: S3 key required with --from-s3"
    exit 1
  fi
  mkdir -p "$BACKUP_DIR"
  BACKUP_FILE="$BACKUP_DIR/$(basename "$S3_KEY")"
  SPACES_ENDPOINT="${DO_SPACES_ENDPOINT:-}"
  S3_EXTRA_ARGS=""
  [ -n "$SPACES_ENDPOINT" ] && S3_EXTRA_ARGS="--endpoint-url $SPACES_ENDPOINT"
  log "Downloading from S3: s3://$S3_BUCKET/$S3_KEY"
  aws s3 cp "s3://$S3_BUCKET/$S3_KEY" "$BACKUP_FILE" $S3_EXTRA_ARGS
fi

if [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: Backup file not found: $BACKUP_FILE"
  exit 1
fi

# ── Verify backup integrity ────────────────────────────────────────────────
log "Verifying backup integrity..."
if ! gunzip -t "$BACKUP_FILE"; then
  echo "ERROR: Backup file is corrupted: $BACKUP_FILE"
  exit 1
fi

# ── Confirmation ───────────────────────────────────────────────────────────
echo ""
echo "============================================"
echo "  DonorLens Database Restore"
echo "============================================"
echo ""
log "WARNING: This will DROP and recreate the database '$DB_NAME'."
log "Backup file: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
echo ""
read -rp "Are you sure? Type 'yes' to confirm: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  log "Restore cancelled."
  exit 0
fi

# ── Pre-restore safety backup ──────────────────────────────────────────────
log "Creating pre-restore safety backup..."
mkdir -p "$BACKUP_DIR"
PRE_RESTORE="$BACKUP_DIR/pre-restore-$(date +%Y%m%d_%H%M%S).sql.gz"
if docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --clean --if-exists 2>/dev/null \
  | gzip > "$PRE_RESTORE"; then
  log "Safety backup created: $PRE_RESTORE ($(du -h "$PRE_RESTORE" | cut -f1))"
else
  log "WARNING: Could not create safety backup. Proceeding anyway..."
fi

# ── Stop application services ──────────────────────────────────────────────
log "Stopping API, worker, and web services..."
docker compose -f "$COMPOSE_FILE" stop api worker web 2>/dev/null || true

# ── Restore database ──────────────────────────────────────────────────────
log "Restoring database from backup..."
gunzip -c "$BACKUP_FILE" | docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$DB_USER" -d "$DB_NAME" --quiet --single-transaction 2>&1 | tail -5

# ── Run pending migrations ─────────────────────────────────────────────────
log "Running any pending migrations..."
docker compose -f "$COMPOSE_FILE" run --rm migrate

# ── Flush Redis cache (stale after restore) ────────────────────────────────
log "Flushing Redis cache..."
docker compose -f "$COMPOSE_FILE" exec -T redis redis-cli FLUSHALL >/dev/null 2>&1 || true

# ── Restart all services ──────────────────────────────────────────────────
log "Restarting services..."
docker compose -f "$COMPOSE_FILE" up -d api worker web

# ── Health check ──────────────────────────────────────────────────────────
log "Waiting for API health check..."
for i in $(seq 1 30); do
  if docker compose -f "$COMPOSE_FILE" exec -T api \
    node -e "fetch('http://localhost:3001/health/live').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))" 2>/dev/null; then
    log "API is healthy."
    break
  fi
  if [ "$i" -eq 30 ]; then
    log "WARNING: API health check failed after 30 attempts."
    log "Check logs: docker compose -f $COMPOSE_FILE logs api --tail 50"
  fi
  sleep 2
done

log "Restore complete."
echo ""
echo "Next steps:"
echo "  1. Verify the application at your frontend URL"
echo "  2. Check API health: curl http://127.0.0.1:3001/health/ready"
echo "  3. If something is wrong, restore the safety backup:"
echo "     $0 $PRE_RESTORE"
