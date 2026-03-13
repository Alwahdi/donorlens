#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Deployment Script
# Called by CI/CD or manually. Must be run from /opt/donorlens/ as deploy user.
# Usage: ./deploy.sh [--rollback]
# =============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/donorlens}"
COMPOSE_FILE="$APP_DIR/docker-compose.yml"
HEALTH_RETRIES=30
HEALTH_INTERVAL=5

cd "$APP_DIR"

# Load env for GHCR credentials
set -a
source "$APP_DIR/.env"
set +a

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# ---- Rollback ---------------------------------------------------------------
if [ "${1:-}" = "--rollback" ]; then
  if [ -f "$APP_DIR/.previous-images" ]; then
    log "Rolling back to previous images..."
    source "$APP_DIR/.previous-images"
    export API_IMAGE WEB_IMAGE
    docker compose -f "$COMPOSE_FILE" up -d api web
    log "Rollback complete."
    exit 0
  else
    log "ERROR: No .previous-images file found. Cannot rollback."
    exit 1
  fi
fi

# ---- Login to GHCR ----------------------------------------------------------
log "Logging in to GHCR..."
echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USERNAME" --password-stdin

# ---- Save current image digests for rollback ---------------------------------
log "Saving current image tags for rollback..."
{
  echo "API_IMAGE=$(docker compose -f "$COMPOSE_FILE" images api --format json 2>/dev/null | jq -r '.[0].Repository + ":" + .[0].Tag' 2>/dev/null || echo 'unknown')"
  echo "WEB_IMAGE=$(docker compose -f "$COMPOSE_FILE" images web --format json 2>/dev/null | jq -r '.[0].Repository + ":" + .[0].Tag' 2>/dev/null || echo 'unknown')"
} > "$APP_DIR/.previous-images"

# ---- Pull latest images ------------------------------------------------------
log "Pulling latest images..."
docker compose -f "$COMPOSE_FILE" pull api web

# ---- Pre-migration database backup -------------------------------------------
log "Creating pre-migration database backup..."
BACKUP_DIR="$APP_DIR/backups"
BACKUP_FILE="$BACKUP_DIR/pre-deploy-$(date +%Y%m%d_%H%M%S).sql.gz"
mkdir -p "$BACKUP_DIR"

if docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-postgres}" "${POSTGRES_DB:-donorlens}" 2>/dev/null | gzip > "$BACKUP_FILE"; then
  log "Backup saved to $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
else
  log "WARNING: Database backup failed. Proceeding with caution..."
fi

# Rotate backups — keep last 10
ls -1t "$BACKUP_DIR"/pre-deploy-*.sql.gz 2>/dev/null | tail -n +11 | xargs -r rm -f

# ---- Run migrations ----------------------------------------------------------
log "Running database migrations..."
if ! docker compose -f "$COMPOSE_FILE" run --rm migrate; then
  log "ERROR: Migration failed! Aborting deployment."
  log "To restore: gunzip -c $BACKUP_FILE | docker compose -f $COMPOSE_FILE exec -T postgres psql -U ${POSTGRES_USER:-postgres} ${POSTGRES_DB:-donorlens}"
  exit 1
fi

# ---- Ensure infrastructure services are running ------------------------------
log "Ensuring postgres and redis are running..."
docker compose -f "$COMPOSE_FILE" up -d postgres redis

log "Waiting for infrastructure health..."
sleep 10

# ---- Restart application services -------------------------------------------
log "Restarting api..."
docker compose -f "$COMPOSE_FILE" up -d --no-deps api

log "Restarting web..."
docker compose -f "$COMPOSE_FILE" up -d --no-deps web

# ---- Health check verification -----------------------------------------------
check_health() {
  local service="$1"
  local url="$2"
  local attempt=0

  while [ $attempt -lt $HEALTH_RETRIES ]; do
    if curl -sf -o /dev/null "$url"; then
      log "$service is healthy."
      return 0
    fi
    attempt=$((attempt + 1))
    sleep $HEALTH_INTERVAL
  done

  log "ERROR: $service failed health check after $((HEALTH_RETRIES * HEALTH_INTERVAL))s"
  return 1
}

log "Verifying health..."
HEALTH_OK=true
check_health "API" "http://127.0.0.1:3001/health/live" || HEALTH_OK=false
check_health "Web" "http://127.0.0.1:3000/" || HEALTH_OK=false

if [ "$HEALTH_OK" = false ]; then
  log "WARNING: Health checks failed. Consider rolling back: ./deploy.sh --rollback"
  exit 1
fi

# ---- Cleanup -----------------------------------------------------------------
log "Pruning old images..."
docker image prune -f --filter "until=72h" >/dev/null 2>&1 || true

log "Deployment complete!"
