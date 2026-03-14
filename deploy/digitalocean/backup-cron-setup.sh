#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Install Backup Cron Job
# Adds a daily 2 AM backup cron entry for the current user.
# =============================================================================
set -euo pipefail

BACKUP_SCRIPT="/opt/donorlens/backup.sh"
LOG_FILE="/var/log/donorlens-backup.log"
CRON_SCHEDULE="0 2 * * *"
CRON_LINE="$CRON_SCHEDULE $BACKUP_SCRIPT >> $LOG_FILE 2>&1"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

# Verify backup script exists
if [[ ! -f "$BACKUP_SCRIPT" ]]; then
  echo "ERROR: Backup script not found at $BACKUP_SCRIPT"
  echo "Copy it first: cp backup.sh $BACKUP_SCRIPT && chmod +x $BACKUP_SCRIPT"
  exit 1
fi

# Ensure backup script is executable
chmod +x "$BACKUP_SCRIPT"

# Create log file if it doesn't exist
touch "$LOG_FILE" 2>/dev/null || sudo touch "$LOG_FILE"
chmod 644 "$LOG_FILE" 2>/dev/null || sudo chmod 644 "$LOG_FILE"

# Check if cron job already exists
if crontab -l 2>/dev/null | grep -qF "$BACKUP_SCRIPT"; then
  log "Cron job already installed:"
  crontab -l | grep -F "$BACKUP_SCRIPT"
  exit 0
fi

# Add cron job (preserve existing entries)
(crontab -l 2>/dev/null || true; echo "$CRON_LINE") | crontab -

log "Cron job installed: $CRON_LINE"
log "Log file: $LOG_FILE"
log "Verify with: crontab -l"
