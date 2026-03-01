# DonorLens v2 — Digital Ocean Deployment

## Architecture

```
Internet → DO Droplet (Ubuntu 24.04, 4GB RAM)
  ├── Nginx (SSL via Certbot)
  │   ├── app.donorlens.com → web:3000
  │   └── api.donorlens.com → api:3001
  └── Docker Compose
      ├── api (GHCR image)
      ├── web (GHCR image)
      ├── postgres (pgvector/pg16)
      └── redis (redis:7-alpine)
```

## Initial Setup

```bash
# 1. SSH into droplet as root
ssh root@YOUR_DROPLET_IP

# 2. Run provisioning script
CERTBOT_EMAIL=you@example.com bash setup.sh

# 3. Copy files to /opt/donorlens/
cp docker-compose.prod.yml /opt/donorlens/docker-compose.yml
cp deploy.sh backup.sh /opt/donorlens/
chmod +x /opt/donorlens/deploy.sh /opt/donorlens/backup.sh

# 4. Install Nginx configs
cp nginx/api.conf /etc/nginx/sites-available/api.donorlens.com
cp nginx/web.conf /etc/nginx/sites-available/app.donorlens.com
ln -sf /etc/nginx/sites-available/api.donorlens.com /etc/nginx/sites-enabled/
ln -sf /etc/nginx/sites-available/app.donorlens.com /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# 5. Edit production secrets
nano /opt/donorlens/.env

# 6. First deploy
su - deploy
cd /opt/donorlens
./deploy.sh
```

## CI/CD

Pushes to `main` trigger:
1. Build & push Docker images to GHCR
2. SSH into droplet as `deploy` user
3. Run `/opt/donorlens/deploy.sh`

Required GitHub secrets: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_USER`

## Operations

```bash
# View logs
docker compose -f /opt/donorlens/docker-compose.yml logs -f api
docker compose -f /opt/donorlens/docker-compose.yml logs -f web

# Restart a service
docker compose -f /opt/donorlens/docker-compose.yml restart api

# Manual deploy
ssh deploy@YOUR_DROPLET_IP "cd /opt/donorlens && ./deploy.sh"

# Rollback
ssh deploy@YOUR_DROPLET_IP "cd /opt/donorlens && ./deploy.sh --rollback"

# Manual backup
ssh deploy@YOUR_DROPLET_IP "/opt/donorlens/backup.sh"

# Restore from backup
gunzip -c /opt/donorlens/backups/daily/donorlens_YYYYMMDD_HHMMSS.sql.gz | \
  docker compose -f /opt/donorlens/docker-compose.yml exec -T postgres \
  psql -U donorlens -d donorlens

# SSL certificate renewal (auto via certbot timer, manual if needed)
certbot renew --dry-run
```
