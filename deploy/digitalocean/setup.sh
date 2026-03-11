#!/usr/bin/env bash
# =============================================================================
# DonorLens v2 — Digital Ocean Droplet Provisioning
# Run once on a fresh Ubuntu 24.04 droplet as root.
# Usage: curl -sSf <raw-url> | bash   OR   bash setup.sh
# =============================================================================
set -euo pipefail

APP_DIR="/opt/donorlens"
DEPLOY_USER="deploy"
DOMAINS=("app.donorlens.com" "api.donorlens.com")
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"

echo "==> DonorLens v2 — Droplet Setup"

# ---- System updates --------------------------------------------------------
echo "==> Updating system packages..."
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y -qq

# ---- Install dependencies ---------------------------------------------------
echo "==> Installing dependencies..."
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
  ca-certificates curl gnupg lsb-release \
  nginx certbot python3-certbot-nginx \
  fail2ban ufw \
  jq htop unzip

# ---- Docker -----------------------------------------------------------------
echo "==> Installing Docker..."
if ! command -v docker &>/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
    https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
    docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
fi

# ---- Docker log rotation ----------------------------------------------------
echo "==> Configuring Docker log rotation..."
mkdir -p /etc/docker
cat > /etc/docker/daemon.json <<'DAEMON'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
DAEMON
systemctl restart docker

# ---- Deploy user -------------------------------------------------------------
echo "==> Creating deploy user..."
if ! id "$DEPLOY_USER" &>/dev/null; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
  usermod -aG docker "$DEPLOY_USER"
  mkdir -p /home/$DEPLOY_USER/.ssh
  # Copy root's authorized_keys so the same SSH key works for deploys
  if [ -f /root/.ssh/authorized_keys ]; then
    cp /root/.ssh/authorized_keys /home/$DEPLOY_USER/.ssh/authorized_keys
  fi
  chown -R $DEPLOY_USER:$DEPLOY_USER /home/$DEPLOY_USER/.ssh
  chmod 700 /home/$DEPLOY_USER/.ssh
  chmod 600 /home/$DEPLOY_USER/.ssh/authorized_keys 2>/dev/null || true
fi

# ---- Firewall ----------------------------------------------------------------
echo "==> Configuring firewall..."
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow "Nginx Full"
ufw --force enable

# ---- Fail2ban ----------------------------------------------------------------
echo "==> Configuring fail2ban..."
cat > /etc/fail2ban/jail.local <<'F2B'
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5

[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log

[nginx-limit-req]
enabled = true
port = http,https
filter = nginx-limit-req
logpath = /var/log/nginx/error.log
F2B
systemctl enable --now fail2ban
systemctl restart fail2ban

# ---- App directory -----------------------------------------------------------
echo "==> Creating application directory..."
mkdir -p "$APP_DIR"/{backups,nginx}
chown -R $DEPLOY_USER:$DEPLOY_USER "$APP_DIR"

# ---- Nginx -------------------------------------------------------------------
echo "==> Configuring Nginx..."
# Remove default site
rm -f /etc/nginx/sites-enabled/default

# Create initial HTTP-only configs for Certbot challenge
for domain in "${DOMAINS[@]}"; do
  cat > "/etc/nginx/sites-available/$domain" <<NGINX
server {
    listen 80;
    server_name $domain;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}
NGINX
  ln -sf "/etc/nginx/sites-available/$domain" "/etc/nginx/sites-enabled/$domain"
done

nginx -t && systemctl reload nginx

# ---- SSL Certificates --------------------------------------------------------
echo "==> Setting up SSL certificates..."
if [ -n "$CERTBOT_EMAIL" ]; then
  for domain in "${DOMAINS[@]}"; do
    certbot --nginx -d "$domain" --non-interactive --agree-tos -m "$CERTBOT_EMAIL" --redirect
  done
  echo "==> SSL certificates obtained. Now install production Nginx configs."
else
  echo "!!! CERTBOT_EMAIL not set. Skipping SSL setup."
  echo "!!! Run manually: certbot --nginx -d app.donorlens.com -d api.donorlens.com --agree-tos -m you@example.com"
fi

# ---- .env template -----------------------------------------------------------
if [ ! -f "$APP_DIR/.env" ]; then
  echo "==> Creating .env template..."
  cat > "$APP_DIR/.env" <<'ENVTEMPLATE'
# Generated by setup.sh — fill in all values before deploying.
# See .env.example in the repo for descriptions.

API_IMAGE=ghcr.io/OWNER/REPO/api:latest
WEB_IMAGE=ghcr.io/OWNER/REPO/web:latest

POSTGRES_DB=donorlens
POSTGRES_USER=donorlens
POSTGRES_PASSWORD=CHANGE_ME

PORT=3001
NODE_ENV=production
LOG_LEVEL=info
API_URL=https://api.donorlens.com
FRONTEND_URL=https://app.donorlens.com
CORS_ORIGINS=https://app.donorlens.com

SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
JWT_SECRET=

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_CONNECT_WEBHOOK_SECRET=

SENDGRID_API_KEY=
SENDGRID_FROM_EMAIL=noreply@donorlens.com
SENDGRID_FROM_NAME=DonorLens

ANTHROPIC_API_KEY=
OPENAI_API_KEY=

SENTRY_DSN=

GHCR_USERNAME=
GHCR_TOKEN=
ENVTEMPLATE
  chmod 600 "$APP_DIR/.env"
  chown $DEPLOY_USER:$DEPLOY_USER "$APP_DIR/.env"
fi

# ---- Backup cron -------------------------------------------------------------
echo "==> Setting up database backup cron..."
BACKUP_SCRIPT="$APP_DIR/backup.sh"
if [ -f "$BACKUP_SCRIPT" ]; then
  chmod +x "$BACKUP_SCRIPT"
fi
# Daily backup at 2:00 AM
CRON_LINE="0 2 * * * $APP_DIR/backup.sh >> /var/log/donorlens-backup.log 2>&1"
(crontab -u $DEPLOY_USER -l 2>/dev/null | grep -v "donorlens.*backup" || true; echo "$CRON_LINE") | crontab -u $DEPLOY_USER -

# Weekly backup verification — Sundays at 3:00 AM
VERIFY_SCRIPT="$APP_DIR/verify-backup.sh"
if [ -f "$VERIFY_SCRIPT" ]; then
  chmod +x "$VERIFY_SCRIPT"
fi
VERIFY_CRON="0 3 * * 0 $APP_DIR/verify-backup.sh >> /var/log/donorlens-backup-verify.log 2>&1"
(crontab -u $DEPLOY_USER -l 2>/dev/null | grep -v "verify-backup" || true; echo "$VERIFY_CRON") | crontab -u $DEPLOY_USER -

# ---- Certbot auto-renew cron ------------------------------------------------
# Certbot installs its own systemd timer, but verify it's active
systemctl enable --now certbot.timer 2>/dev/null || true

# ---- Summary -----------------------------------------------------------------
echo ""
echo "=========================================="
echo " Setup Complete!"
echo "=========================================="
echo ""
echo " Next steps:"
echo "  1. Edit $APP_DIR/.env with production secrets"
echo "  2. Copy docker-compose.prod.yml to $APP_DIR/docker-compose.yml"
echo "  3. Copy deploy.sh and backup.sh to $APP_DIR/"
echo "  4. Copy nginx/*.conf to /etc/nginx/sites-available/ and symlink to sites-enabled/"
echo "  5. Run: nginx -t && systemctl reload nginx"
echo "  6. Run first deploy: cd $APP_DIR && ./deploy.sh"
echo ""
echo " SSH deploy user: $DEPLOY_USER"
echo " App directory:   $APP_DIR"
echo ""
