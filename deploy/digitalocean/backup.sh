#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Automated PostgreSQL Backup to DigitalOcean Spaces
# Run via cron: 0 2 * * * /opt/donorlens/backup.sh >> /var/log/donorlens-backup.log 2>&1
# =============================================================================
set -euo pipefail

# ── Configuration ────────────────────────────────────────────────────────────

APP_DIR="${APP_DIR:-/opt/donorlens}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
ENV_FILE="$APP_DIR/.env"

# ── Load environment ────────────────────────────────────────────────────────

load_env() {
  if [[ -f "$ENV_FILE" ]]; then
    set -a
    # shellcheck source=/dev/null
    source "$ENV_FILE"
    set +a
  else
    log "WARNING: $ENV_FILE not found, using environment variables"
  fi
}

# ── Helpers ──────────────────────────────────────────────────────────────────

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

die() {
  log "ERROR: $*"
  exit 1
}

human_size() {
  du -h "$1" 2>/dev/null | cut -f1
}

elapsed() {
  local start=$1
  local end
  end=$(date +%s)
  echo "$(( end - start ))s"
}

# ── Parse DATABASE_URL ───────────────────────────────────────────────────────

parse_database_url() {
  local url="${DATABASE_URL:-}"
  [[ -z "$url" ]] && die "DATABASE_URL is not set"

  # postgresql://user:pass@host:port/dbname
  DB_USER=$(echo "$url" | sed -n 's|.*://\([^:]*\):.*|\1|p')
  DB_PASS=$(echo "$url" | sed -n 's|.*://[^:]*:\([^@]*\)@.*|\1|p')
  DB_HOST=$(echo "$url" | sed -n 's|.*@\([^:]*\):.*|\1|p')
  DB_PORT=$(echo "$url" | sed -n 's|.*@[^:]*:\([0-9]*\)/.*|\1|p')
  DB_NAME=$(echo "$url" | sed -n 's|.*/\([^?]*\).*|\1|p')

  [[ -z "$DB_USER" || -z "$DB_HOST" || -z "$DB_NAME" ]] && die "Failed to parse DATABASE_URL"
  DB_PORT="${DB_PORT:-5432}"
}

# ── Validate prerequisites ───────────────────────────────────────────────────

check_prerequisites() {
  command -v pg_dump &>/dev/null || die "pg_dump not found. Install postgresql-client."

  local spaces_configured=true
  [[ -z "${DO_SPACES_BUCKET:-}" ]] && spaces_configured=false
  [[ -z "${DO_SPACES_REGION:-}" ]] && spaces_configured=false
  [[ -z "${DO_SPACES_KEY:-}" ]] && spaces_configured=false
  [[ -z "${DO_SPACES_SECRET:-}" ]] && spaces_configured=false

  if [[ "$spaces_configured" == "true" ]]; then
    command -v aws &>/dev/null || die "aws CLI not found but DO Spaces is configured. Install awscli."
    SPACES_ENABLED=true
    SPACES_ENDPOINT="https://${DO_SPACES_REGION}.digitaloceanspaces.com"
  else
    SPACES_ENABLED=false
    log "WARNING: DO Spaces not fully configured — backups will be local only"
  fi

  if [[ -n "${BACKUP_GPG_KEY:-}" ]]; then
    command -v gpg &>/dev/null || die "gpg not found but BACKUP_GPG_KEY is set"
    GPG_ENABLED=true
  else
    GPG_ENABLED=false
  fi
}

# ── Create dump ──────────────────────────────────────────────────────────────

create_dump() {
  local timestamp
  timestamp=$(date +%Y%m%d_%H%M%S)
  local dump_file="$BACKUP_DIR/donorlens_${timestamp}.dump"
  local start
  start=$(date +%s)

  log "Starting pg_dump (custom format, compression level 6)..."
  PGPASSWORD="$DB_PASS" pg_dump \
    --host="$DB_HOST" \
    --port="$DB_PORT" \
    --username="$DB_USER" \
    --dbname="$DB_NAME" \
    --format=custom \
    --compress=6 \
    --no-owner \
    --no-privileges \
    --file="$dump_file" \
    || die "pg_dump failed"

  log "Dump created: $(human_size "$dump_file") in $(elapsed "$start")"

  # GPG encrypt if configured
  if [[ "$GPG_ENABLED" == "true" ]]; then
    log "Encrypting backup with GPG key $BACKUP_GPG_KEY..."
    gpg --batch --yes --trust-model always \
      --recipient "$BACKUP_GPG_KEY" \
      --encrypt "$dump_file" \
      || die "GPG encryption failed"
    rm -f "$dump_file"
    dump_file="${dump_file}.gpg"
    log "Encrypted backup: $(human_size "$dump_file")"
  fi

  DUMP_FILE="$dump_file"
  DUMP_FILENAME=$(basename "$dump_file")
}

# ── Upload to DO Spaces ─────────────────────────────────────────────────────

upload_to_spaces() {
  [[ "$SPACES_ENABLED" != "true" ]] && return 0

  local year_month
  year_month=$(date +%Y/%m)
  local s3_path="s3://${DO_SPACES_BUCKET}/backups/${year_month}/${DUMP_FILENAME}"
  local start
  start=$(date +%s)

  log "Uploading to DO Spaces: $s3_path"
  AWS_ACCESS_KEY_ID="$DO_SPACES_KEY" \
  AWS_SECRET_ACCESS_KEY="$DO_SPACES_SECRET" \
  aws s3 cp "$DUMP_FILE" "$s3_path" \
    --endpoint-url "$SPACES_ENDPOINT" \
    --quiet \
    || die "Upload to DO Spaces failed"

  log "Upload complete in $(elapsed "$start")"
}

# ── Organize local copies (daily / weekly / monthly) ─────────────────────────

organize_local() {
  local day_of_week day_of_month
  day_of_week=$(date +%u)   # 1=Monday, 7=Sunday
  day_of_month=$(date +%d)

  mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly" "$BACKUP_DIR/monthly"

  cp "$DUMP_FILE" "$BACKUP_DIR/daily/"
  log "Saved daily backup"

  if [[ "$day_of_week" -eq 7 ]]; then
    cp "$DUMP_FILE" "$BACKUP_DIR/weekly/"
    log "Saved weekly backup (Sunday)"
  fi

  if [[ "$day_of_month" == "01" ]]; then
    cp "$DUMP_FILE" "$BACKUP_DIR/monthly/"
    log "Saved monthly backup (1st of month)"
  fi

  # Remove the working copy
  rm -f "$DUMP_FILE"
}

# ── Retention cleanup ───────────────────────────────────────────────────────

cleanup_old_backups() {
  log "Applying retention policy..."

  # Local: remove anything older than 48 hours from working dir
  find "$BACKUP_DIR" -maxdepth 1 -name "donorlens_*" -mmin +2880 -delete 2>/dev/null || true

  # Daily: keep last 7
  find "$BACKUP_DIR/daily" -name "donorlens_*" -mtime +7 -delete 2>/dev/null || true

  # Weekly: keep last 4
  find "$BACKUP_DIR/weekly" -name "donorlens_*" -mtime +28 -delete 2>/dev/null || true

  # Monthly: keep last 3
  find "$BACKUP_DIR/monthly" -name "donorlens_*" -mtime +93 -delete 2>/dev/null || true

  # Remote: clean old backups from Spaces
  if [[ "$SPACES_ENABLED" == "true" ]]; then
    cleanup_remote_backups
  fi

  local daily_count weekly_count monthly_count total_size
  daily_count=$(find "$BACKUP_DIR/daily" -name "donorlens_*" 2>/dev/null | wc -l)
  weekly_count=$(find "$BACKUP_DIR/weekly" -name "donorlens_*" 2>/dev/null | wc -l)
  monthly_count=$(find "$BACKUP_DIR/monthly" -name "donorlens_*" 2>/dev/null | wc -l)
  total_size=$(du -sh "$BACKUP_DIR" 2>/dev/null | cut -f1)

  log "Retention: daily=$daily_count, weekly=$weekly_count, monthly=$monthly_count, total=$total_size"
}

cleanup_remote_backups() {
  # List all remote backups and remove those beyond retention
  # Keep last 7 daily, 4 weekly, 3 monthly by date prefix
  # Simple approach: remove files older than 93 days from Spaces
  local cutoff_date
  cutoff_date=$(date -d '93 days ago' +%Y/%m 2>/dev/null || date -v-93d +%Y/%m 2>/dev/null || return 0)

  log "Remote cleanup: removing backups older than 93 days from Spaces"
  AWS_ACCESS_KEY_ID="$DO_SPACES_KEY" \
  AWS_SECRET_ACCESS_KEY="$DO_SPACES_SECRET" \
  aws s3 ls "s3://${DO_SPACES_BUCKET}/backups/" \
    --endpoint-url "$SPACES_ENDPOINT" \
    --recursive 2>/dev/null \
    | awk '{print $4}' \
    | while read -r key; do
        # Extract year/month from path
        local ym
        ym=$(echo "$key" | grep -oP '\d{4}/\d{2}' | head -1)
        if [[ -n "$ym" && "$ym" < "$cutoff_date" ]]; then
          AWS_ACCESS_KEY_ID="$DO_SPACES_KEY" \
          AWS_SECRET_ACCESS_KEY="$DO_SPACES_SECRET" \
          aws s3 rm "s3://${DO_SPACES_BUCKET}/$key" \
            --endpoint-url "$SPACES_ENDPOINT" \
            --quiet 2>/dev/null || true
        fi
      done || true
}

# ── Main ─────────────────────────────────────────────────────────────────────

main() {
  local overall_start
  overall_start=$(date +%s)

  log "=== DonorLens Backup Starting ==="

  load_env
  parse_database_url
  check_prerequisites

  mkdir -p "$BACKUP_DIR"

  create_dump
  upload_to_spaces
  organize_local
  cleanup_old_backups

  log "=== Backup Complete in $(elapsed "$overall_start") ==="
}

main "$@"
