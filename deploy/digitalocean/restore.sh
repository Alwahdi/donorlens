#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Restore PostgreSQL from Backup
# Usage: ./restore.sh <backup-file-or-s3-key> [--confirm]
#
# Examples:
#   ./restore.sh /opt/donorlens/backups/daily/donorlens_20260314_020000.dump
#   ./restore.sh s3://donorlens-backups/backups/2026/03/donorlens_20260314_020000.dump
#   ./restore.sh s3://donorlens-backups/backups/2026/03/donorlens_20260314_020000.dump.gpg --confirm
# =============================================================================
set -euo pipefail

# ── Configuration ────────────────────────────────────────────────────────────

APP_DIR="${APP_DIR:-/opt/donorlens}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
ENV_FILE="$APP_DIR/.env"
CONFIRM=false
BACKUP_SOURCE=""
TEMP_DIR=""

# ── Helpers ──────────────────────────────────────────────────────────────────

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

die() {
  log "ERROR: $*"
  exit 1
}

cleanup_temp() {
  [[ -n "$TEMP_DIR" && -d "$TEMP_DIR" ]] && rm -rf "$TEMP_DIR"
}
trap cleanup_temp EXIT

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

# ── Parse DATABASE_URL ───────────────────────────────────────────────────────

parse_database_url() {
  local url="${DATABASE_URL:-}"
  [[ -z "$url" ]] && die "DATABASE_URL is not set"

  DB_USER=$(echo "$url" | sed -n 's|.*://\([^:]*\):.*|\1|p')
  DB_PASS=$(echo "$url" | sed -n 's|.*://[^:]*:\([^@]*\)@.*|\1|p')
  DB_HOST=$(echo "$url" | sed -n 's|.*@\([^:]*\):.*|\1|p')
  DB_PORT=$(echo "$url" | sed -n 's|.*@[^:]*:\([0-9]*\)/.*|\1|p')
  DB_NAME=$(echo "$url" | sed -n 's|.*/\([^?]*\).*|\1|p')

  [[ -z "$DB_USER" || -z "$DB_HOST" || -z "$DB_NAME" ]] && die "Failed to parse DATABASE_URL"
  DB_PORT="${DB_PORT:-5432}"
}

# ── Parse arguments ─────────────────────────────────────────────────────────

parse_args() {
  if [[ $# -lt 1 ]]; then
    echo "Usage: $0 <backup-file-or-s3-key> [--confirm]"
    echo ""
    echo "  backup-file-or-s3-key   Local file path or s3:// URI"
    echo "  --confirm               Skip interactive confirmation prompt"
    echo ""
    echo "Available local backups:"
    echo "  Daily:"
    ls -lh "$BACKUP_DIR/daily/"donorlens_*.dump* 2>/dev/null || echo "    (none)"
    echo "  Weekly:"
    ls -lh "$BACKUP_DIR/weekly/"donorlens_*.dump* 2>/dev/null || echo "    (none)"
    echo "  Monthly:"
    ls -lh "$BACKUP_DIR/monthly/"donorlens_*.dump* 2>/dev/null || echo "    (none)"
    exit 1
  fi

  for arg in "$@"; do
    case "$arg" in
      --confirm)
        CONFIRM=true
        ;;
      *)
        [[ -z "$BACKUP_SOURCE" ]] && BACKUP_SOURCE="$arg"
        ;;
    esac
  done

  [[ -z "$BACKUP_SOURCE" ]] && die "No backup source specified"
}

# ── Acquire backup file ─────────────────────────────────────────────────────

acquire_backup() {
  TEMP_DIR=$(mktemp -d)

  if [[ "$BACKUP_SOURCE" == s3://* ]]; then
    download_from_spaces
  elif [[ -f "$BACKUP_SOURCE" ]]; then
    BACKUP_FILE="$BACKUP_SOURCE"
    log "Using local backup: $BACKUP_FILE"
  else
    die "Backup not found: $BACKUP_SOURCE"
  fi

  # Decrypt if .gpg extension
  if [[ "$BACKUP_FILE" == *.gpg ]]; then
    decrypt_backup
  fi

  log "Backup file: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"
}

download_from_spaces() {
  local region="${DO_SPACES_REGION:-}"
  local key="${DO_SPACES_KEY:-}"
  local secret="${DO_SPACES_SECRET:-}"

  [[ -z "$region" || -z "$key" || -z "$secret" ]] && die "DO Spaces credentials not configured (need DO_SPACES_REGION, DO_SPACES_KEY, DO_SPACES_SECRET)"
  command -v aws &>/dev/null || die "aws CLI not found"

  local endpoint="https://${region}.digitaloceanspaces.com"
  local filename
  filename=$(basename "$BACKUP_SOURCE")
  BACKUP_FILE="$TEMP_DIR/$filename"

  log "Downloading from DO Spaces: $BACKUP_SOURCE"
  AWS_ACCESS_KEY_ID="$key" \
  AWS_SECRET_ACCESS_KEY="$secret" \
  aws s3 cp "$BACKUP_SOURCE" "$BACKUP_FILE" \
    --endpoint-url "$endpoint" \
    || die "Failed to download from DO Spaces"

  log "Downloaded: $(du -h "$BACKUP_FILE" | cut -f1)"
}

decrypt_backup() {
  command -v gpg &>/dev/null || die "gpg not found but backup is GPG-encrypted"

  local decrypted="${BACKUP_FILE%.gpg}"
  # If file is in temp dir, decrypt in place; otherwise decrypt to temp
  if [[ "$BACKUP_FILE" != "$TEMP_DIR"/* ]]; then
    decrypted="$TEMP_DIR/$(basename "${BACKUP_FILE%.gpg}")"
  fi

  log "Decrypting GPG-encrypted backup..."
  gpg --batch --yes --decrypt --output "$decrypted" "$BACKUP_FILE" \
    || die "GPG decryption failed"

  BACKUP_FILE="$decrypted"
  log "Decrypted: $(du -h "$BACKUP_FILE" | cut -f1)"
}

# ── Confirmation ─────────────────────────────────────────────────────────────

confirm_restore() {
  echo ""
  echo "============================================"
  echo "  DonorLens Database Restore"
  echo "============================================"
  echo ""
  echo "  Database: $DB_NAME @ $DB_HOST:$DB_PORT"
  echo "  Backup:   $BACKUP_FILE"
  echo "  Size:     $(du -h "$BACKUP_FILE" | cut -f1)"
  echo ""
  echo "  WARNING: This will overwrite the current database."
  echo ""

  if [[ "$CONFIRM" == "true" ]]; then
    log "Skipping confirmation (--confirm flag set)"
    return 0
  fi

  read -rp "Type 'yes' to proceed: " answer
  if [[ "$answer" != "yes" ]]; then
    log "Restore cancelled by user"
    exit 0
  fi
}

# ── Pre-restore safety backup ───────────────────────────────────────────────

create_safety_backup() {
  local safety_file="$BACKUP_DIR/pre-restore-$(date +%Y%m%d_%H%M%S).dump"
  mkdir -p "$BACKUP_DIR"

  log "Creating pre-restore safety backup..."
  if PGPASSWORD="$DB_PASS" pg_dump \
    --host="$DB_HOST" \
    --port="$DB_PORT" \
    --username="$DB_USER" \
    --dbname="$DB_NAME" \
    --format=custom \
    --compress=6 \
    --file="$safety_file" 2>/dev/null; then
    log "Safety backup: $safety_file ($(du -h "$safety_file" | cut -f1))"
    SAFETY_BACKUP="$safety_file"
  else
    log "WARNING: Could not create safety backup. Proceeding anyway."
    SAFETY_BACKUP=""
  fi
}

# ── Restore ──────────────────────────────────────────────────────────────────

restore_database() {
  local start
  start=$(date +%s)

  log "Restoring database from backup..."
  PGPASSWORD="$DB_PASS" pg_restore \
    --host="$DB_HOST" \
    --port="$DB_PORT" \
    --username="$DB_USER" \
    --dbname="$DB_NAME" \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges \
    --single-transaction \
    "$BACKUP_FILE" \
    || die "pg_restore failed"

  local end
  end=$(date +%s)
  log "Restore completed in $(( end - start ))s"
}

# ── Main ─────────────────────────────────────────────────────────────────────

main() {
  parse_args "$@"
  load_env
  parse_database_url

  acquire_backup
  confirm_restore
  create_safety_backup
  restore_database

  log "=== Restore Complete ==="
  echo ""
  echo "Next steps:"
  echo "  1. Verify the application at your frontend URL"
  echo "  2. Check API health: curl http://127.0.0.1:3001/health/ready"
  if [[ -n "${SAFETY_BACKUP:-}" ]]; then
    echo "  3. If something is wrong, roll back with:"
    echo "     $0 $SAFETY_BACKUP --confirm"
  fi
}

main "$@"
