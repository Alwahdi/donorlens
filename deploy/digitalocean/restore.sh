#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Database Restore Script
# Usage: ./restore.sh <backup_file.sql.gz>
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/donorlens}"
COMPOSE_FILE="$APP_DIR/docker-compose.yml"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup_file.sql.gz>"
  echo ""
  echo "Available backups:"
  ls -lh "$APP_DIR/backups/daily/" 2>/dev/null || echo "  No daily backups found"
  ls -lh "$APP_DIR/backups/weekly/" 2>/dev/null || echo "  No weekly backups found"
  exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: Backup file not found: $BACKUP_FILE"
  exit 1
fi

# Load env
set -a
source "$APP_DIR/.env"
set +a

log "WARNING: This will DROP and recreate the database '$POSTGRES_DB'."
log "Backup file: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
echo ""
read -rp "Are you sure? Type 'yes' to confirm: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  log "Restore cancelled."
  exit 0
fi

# Stop API and worker to prevent writes during restore
log "Stopping API and worker services..."
docker compose -f "$COMPOSE_FILE" stop api worker web 2>/dev/null || true

# Restore database
log "Restoring database from backup..."
gunzip -c "$BACKUP_FILE" | docker compose -f "$COMPOSE_FILE" exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" --quiet --single-transaction 2>&1 | tail -5

log "Running any pending migrations..."
docker compose -f "$COMPOSE_FILE" run --rm migrate

# Restart services
log "Restarting services..."
docker compose -f "$COMPOSE_FILE" up -d api worker web

# Wait for health check
log "Waiting for API health check..."
for i in $(seq 1 30); do
  if docker compose -f "$COMPOSE_FILE" exec -T api node -e "fetch('http://localhost:3001/health/live').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))" 2>/dev/null; then
    log "API is healthy."
    break
  fi
  sleep 2
done

log "Restore complete."
