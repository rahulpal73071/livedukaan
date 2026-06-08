#!/bin/bash
# ============================================================
# Live Dukaan — Hostinger VPS Deployment Script
# Source: github.com/rahulpal73071/livedukaan (auto-cloned)
# Run as root on a fresh Ubuntu 22.04 VPS
# Domains: backend  → livedukaan.server.tcagro.com
#          frontend → livedukaan.tcagro.com
# ============================================================

set -e

# ── Colours ──────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

ok()   { echo -e "${GREEN}✓ $1${NC}"; }
info() { echo -e "${CYAN}  → $1${NC}"; }
warn() { echo -e "${YELLOW}⚠ $1${NC}"; }
die()  { echo -e "${RED}✗ FATAL: $1${NC}"; exit 1; }

banner() {
  echo -e "\n${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${BOLD}${GREEN}  $1${NC}"
  echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
}

# ── Configuration — edit only this block if needed ───────────
GITHUB_REPO="https://github.com/rahulpal73071/livedukaan.git"
GITHUB_BRANCH="main"           # change if your default branch differs

DB_NAME="livedukaan_db"
DB_USER="tcagro_live_dukaan"
DB_PASS="TCAgro@12345"

BACKEND_DOMAIN="livedukaan.server.tcagro.com"
FRONTEND_DOMAIN="livedukaan.tcagro.com"
ADMIN_EMAIL="admin@tcagro.com"

INSTALL_ROOT="/var/www/livedukaan"
BACKEND_DIR="$INSTALL_ROOT/backend"
FRONTEND_DIR="$INSTALL_ROOT/frontend"
MEDIA_DIR="$INSTALL_ROOT/media"
LOG_DIR="/var/log/livedukaan"
CLONE_DIR="/tmp/livedukaan_src"

# ─────────────────────────────────────────────────────────────

echo -e "\n${BOLD}"
echo "  ██╗     ██╗██╗   ██╗███████╗"
echo "  ██║     ██║██║   ██║██╔════╝"
echo "  ██║     ██║██║   ██║█████╗  "
echo "  ██║     ██║╚██╗ ██╔╝██╔══╝  "
echo "  ███████╗██║ ╚████╔╝ ███████╗"
echo "  ╚══════╝╚═╝  ╚═══╝  ╚══════╝"
echo ""
echo "  DUKAAN — Farm Management Platform"
echo "  Tiera & Cielo Agro Private Limited"
echo -e "${NC}"
echo "  Repo   : $GITHUB_REPO"
echo "  Branch : $GITHUB_BRANCH"
echo "  Backend: https://$BACKEND_DOMAIN"
echo "  Front  : https://$FRONTEND_DOMAIN"
echo ""

# ── Guard: must be root ───────────────────────────────────────
[ "$EUID" -ne 0 ] && die "Please run as root: sudo bash setup_hostinger.sh"

# ─────────────────────────────────────────────────────────────
banner "[1/13] System Update & Core Packages"
# ─────────────────────────────────────────────────────────────
apt-get update -qq
apt-get upgrade -y -qq
apt-get install -y -qq \
    python3-pip python3-venv python3-dev build-essential \
    libpq-dev postgresql postgresql-contrib \
    nginx certbot python3-certbot-nginx \
    git curl ufw unzip
ok "System packages installed"

# ─────────────────────────────────────────────────────────────
banner "[2/13] Node.js 20 LTS + PM2"
# ─────────────────────────────────────────────────────────────
if ! command -v node &>/dev/null || [[ "$(node -v)" != v20* ]]; then
  info "Installing Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash - &>/dev/null
  apt-get install -y -qq nodejs
fi
npm install -g pm2 --silent
ok "Node.js $(node -v)  |  npm $(npm -v)  |  PM2 $(pm2 -v)"

# ─────────────────────────────────────────────────────────────
banner "[3/13] Clone Repository from GitHub"
# ─────────────────────────────────────────────────────────────
rm -rf "$CLONE_DIR"
info "Cloning $GITHUB_REPO  (branch: $GITHUB_BRANCH)..."
git clone --depth 1 --branch "$GITHUB_BRANCH" "$GITHUB_REPO" "$CLONE_DIR" \
  || die "Git clone failed. Check the repo URL and branch name."

# GitHub repo root folder — handles both flat and nested layouts
# The repo is: rahulpal73071-livedukaan/ at root (from the directory structure)
REPO_ROOT="$CLONE_DIR"
# If repo has a sub-folder matching the pattern rahulpal73071-livedukaan
if [ -d "$CLONE_DIR/rahulpal73071-livedukaan" ]; then
  REPO_ROOT="$CLONE_DIR/rahulpal73071-livedukaan"
fi
# Verify key paths exist
[ -f "$REPO_ROOT/backend/manage.py" ]     || die "backend/manage.py not found in repo"
[ -f "$REPO_ROOT/frontend/package.json" ] || die "frontend/package.json not found in repo"
ok "Repository cloned → $REPO_ROOT"

# ─────────────────────────────────────────────────────────────
banner "[4/13] PostgreSQL — Database Setup"
# ─────────────────────────────────────────────────────────────
systemctl start postgresql
systemctl enable postgresql

sudo -u postgres psql -v ON_ERROR_STOP=0 << SQLEOF
DO \$\$ BEGIN
  IF NOT EXISTS (
    SELECT FROM pg_catalog.pg_roles WHERE rolname = '$DB_USER'
  ) THEN
    CREATE ROLE "$DB_USER" WITH LOGIN PASSWORD '$DB_PASS';
    RAISE NOTICE 'Role created.';
  ELSE
    ALTER ROLE "$DB_USER" WITH PASSWORD '$DB_PASS';
    RAISE NOTICE 'Role password updated.';
  END IF;
END \$\$;

SELECT 'CREATE DATABASE $DB_NAME OWNER "$DB_USER"'
  WHERE NOT EXISTS (
    SELECT FROM pg_database WHERE datname = '$DB_NAME'
  )\gexec

GRANT ALL PRIVILEGES ON DATABASE "$DB_NAME" TO "$DB_USER";
\c "$DB_NAME"
GRANT ALL ON SCHEMA public TO "$DB_USER";
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO "$DB_USER";
SQLEOF
ok "Database: $DB_NAME  |  User: $DB_USER"

# ─────────────────────────────────────────────────────────────
banner "[5/13] Directory Layout"
# ─────────────────────────────────────────────────────────────
mkdir -p "$BACKEND_DIR" "$FRONTEND_DIR" "$MEDIA_DIR" "$LOG_DIR"
ok "Directories created under $INSTALL_ROOT"

# ─────────────────────────────────────────────────────────────
banner "[6/13] Django Backend — Install & Configure"
# ─────────────────────────────────────────────────────────────

# Sync source → deployment dir (preserve .env if it exists)
rsync -a --exclude='.env' --exclude='venv/' --exclude='__pycache__/' \
  --exclude='*.pyc' --exclude='db.sqlite3' \
  "$REPO_ROOT/backend/" "$BACKEND_DIR/"
info "Source files synced to $BACKEND_DIR"

cd "$BACKEND_DIR"

# Python virtual environment
if [ ! -d "venv" ]; then
  python3 -m venv venv
  info "Virtualenv created"
fi
source venv/bin/activate

info "Installing Python packages..."
pip install --upgrade pip -q
pip install -r requirements.txt -q
pip install gunicorn -q
ok "Python packages installed"

# Generate a secure random Django secret key
DJANGO_SECRET=$(python3 -c "
import secrets, string
chars = string.ascii_letters + string.digits + '!@#\$%^&*(-_=+)'
print(''.join(secrets.choice(chars) for _ in range(60)))
")

# Write production .env
cat > "$BACKEND_DIR/.env" << ENVEOF
# Live Dukaan — Production Environment
# Generated: $(date -u '+%Y-%m-%d %H:%M UTC')
SECRET_KEY=${DJANGO_SECRET}
DEBUG=False
ALLOWED_HOSTS=${BACKEND_DOMAIN},localhost,127.0.0.1
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}
USE_SQLITE=False
CORS_ALLOWED_ORIGINS=https://${FRONTEND_DOMAIN},http://${FRONTEND_DOMAIN}
MEDIA_URL=/media/
MEDIA_ROOT=${MEDIA_DIR}
ENVEOF
ok ".env written with generated SECRET_KEY"

info "Running database migrations..."
python manage.py migrate --noinput

info "Seeding default data (admin user + categories)..."
python manage.py seed_data || warn "Seed skipped (data may already exist)"

info "Collecting static files..."
python manage.py collectstatic --noinput -v 0
ok "Static files collected → $BACKEND_DIR/staticfiles/"

deactivate
chown -R www-data:www-data "$BACKEND_DIR" "$MEDIA_DIR"
chmod -R 755 "$MEDIA_DIR"
ok "Django backend ready"

# ─────────────────────────────────────────────────────────────
banner "[7/13] Gunicorn — Systemd Service"
# ─────────────────────────────────────────────────────────────
cat > /etc/systemd/system/livedukaan-backend.service << SVCEOF
[Unit]
Description=Live Dukaan — Django/Gunicorn Backend
Documentation=https://${BACKEND_DOMAIN}/api/docs/
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=notify
User=www-data
Group=www-data
WorkingDirectory=${BACKEND_DIR}
Environment="DJANGO_SETTINGS_MODULE=config.settings"
ExecStart=${BACKEND_DIR}/venv/bin/gunicorn \\
    --workers 4 \\
    --worker-class sync \\
    --bind unix:/run/livedukaan-backend.sock \\
    --access-logfile ${LOG_DIR}/access.log \\
    --error-logfile  ${LOG_DIR}/error.log  \\
    --log-level info \\
    --timeout 120 \\
    --max-requests 1000 \\
    --max-requests-jitter 50 \\
    config.wsgi:application
ExecReload=/bin/kill -s HUP \$MAINPID
KillMode=mixed
TimeoutStopSec=5
PrivateTmp=true
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
SVCEOF

systemctl daemon-reload
systemctl enable livedukaan-backend
systemctl restart livedukaan-backend
sleep 2
systemctl is-active --quiet livedukaan-backend && ok "Gunicorn service running" \
  || die "Gunicorn failed to start. Run: journalctl -u livedukaan-backend -n 40"

# ─────────────────────────────────────────────────────────────
banner "[8/13] Next.js Frontend — Build"
# ─────────────────────────────────────────────────────────────

# Sync source (exclude node_modules and .next if exist)
rsync -a --exclude='node_modules/' --exclude='.next/' \
  --exclude='.env.production' \
  "$REPO_ROOT/frontend/" "$FRONTEND_DIR/"
info "Source files synced to $FRONTEND_DIR"

cd "$FRONTEND_DIR"

# Write production env pointing to the backend API
cat > "$FRONTEND_DIR/.env.production" << FENVEOF
NEXT_PUBLIC_API_URL=https://${BACKEND_DOMAIN}
NEXT_PUBLIC_APP_NAME=Live Dukaan
NEXT_PUBLIC_COMPANY=Tiera & Cielo Agro Private Limited
FENVEOF
ok ".env.production written"

info "Installing npm packages (this may take a minute)..."
npm install --silent

info "Building Next.js production bundle..."
npm run build || die "Next.js build failed. Run: cd $FRONTEND_DIR && npm run build"
ok "Next.js build complete"

# ─────────────────────────────────────────────────────────────
banner "[9/13] PM2 — Frontend Process Manager"
# ─────────────────────────────────────────────────────────────

# Detect standalone vs regular build
if [ -f "$FRONTEND_DIR/.next/standalone/server.js" ]; then
  # Copy static assets into standalone output (required by Next.js standalone mode)
  cp -r "$FRONTEND_DIR/.next/static" "$FRONTEND_DIR/.next/standalone/.next/static" 2>/dev/null || true
  cp -r "$FRONTEND_DIR/public"       "$FRONTEND_DIR/.next/standalone/public"        2>/dev/null || true
  NEXT_START_CMD="$FRONTEND_DIR/.next/standalone/server.js"
  START_MODE="standalone"
else
  NEXT_START_CMD="node_modules/.bin/next"
  START_MODE="next start"
fi
info "Build mode: $START_MODE"

cat > "$FRONTEND_DIR/ecosystem.config.js" << PM2EOF
module.exports = {
  apps: [{
    name: 'livedukaan-frontend',
    cwd: '${FRONTEND_DIR}',
    script: '${NEXT_START_CMD}',
    args: $([ "$START_MODE" = "next start" ] && echo '"start --port 3000"' || echo '""'),
    interpreter: 'node',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
      HOSTNAME: '127.0.0.1',
    },
    instances: 2,
    exec_mode: 'cluster',
    watch: false,
    error_file: '${LOG_DIR}/frontend-error.log',
    out_file:   '${LOG_DIR}/frontend-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    max_memory_restart: '512M',
    restart_delay: 3000,
  }]
}
PM2EOF

# Stop any existing instance cleanly
pm2 delete livedukaan-frontend 2>/dev/null || true
pm2 start "$FRONTEND_DIR/ecosystem.config.js"
pm2 save
# Register PM2 to start on reboot
env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 \
  startup systemd -u root --hp /root 2>/dev/null | tail -1 | bash 2>/dev/null || true
ok "PM2 frontend running (2 cluster instances)"

# ─────────────────────────────────────────────────────────────
banner "[10/13] Nginx — Reverse Proxy Config"
# ─────────────────────────────────────────────────────────────

# Backend vhost
cat > /etc/nginx/sites-available/livedukaan-backend << NGXEOF
# Live Dukaan — Django API Backend
# ${BACKEND_DOMAIN}
upstream livedukaan_django {
    server unix:/run/livedukaan-backend.sock fail_timeout=0;
}

server {
    listen 80;
    server_name ${BACKEND_DOMAIN};

    client_max_body_size 20M;
    keepalive_timeout 65;

    # Django Admin & API
    location / {
        proxy_pass         http://livedukaan_django;
        proxy_set_header   Host              \$host;
        proxy_set_header   X-Real-IP         \$remote_addr;
        proxy_set_header   X-Forwarded-For   \$proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto \$scheme;
        proxy_redirect     off;
        proxy_read_timeout 120s;
        proxy_connect_timeout 10s;
    }

    # Serve media files directly — fast & no Python overhead
    location /media/ {
        alias       ${MEDIA_DIR}/;
        expires     30d;
        add_header  Cache-Control "public, no-transform";
        access_log  off;
    }

    # Serve collected static files directly
    location /static/ {
        alias       ${BACKEND_DIR}/staticfiles/;
        expires     365d;
        add_header  Cache-Control "public, immutable";
        access_log  off;
        gzip_static on;
    }

    # Security headers
    add_header X-Frame-Options        "SAMEORIGIN"   always;
    add_header X-Content-Type-Options "nosniff"      always;
    add_header Referrer-Policy        "strict-origin" always;
}
NGXEOF

# Frontend vhost
cat > /etc/nginx/sites-available/livedukaan-frontend << NGXEOF
# Live Dukaan — Next.js Frontend
# ${FRONTEND_DOMAIN}
upstream livedukaan_nextjs {
    server 127.0.0.1:3000;
    keepalive 8;
}

server {
    listen 80;
    server_name ${FRONTEND_DOMAIN};

    client_max_body_size 10M;
    keepalive_timeout 65;

    # Next.js app
    location / {
        proxy_pass         http://livedukaan_nextjs;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade           \$http_upgrade;
        proxy_set_header   Connection        'upgrade';
        proxy_set_header   Host              \$host;
        proxy_set_header   X-Real-IP         \$remote_addr;
        proxy_set_header   X-Forwarded-For   \$proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 120s;
    }

    # Cache immutable Next.js static chunks aggressively
    location /_next/static/ {
        proxy_pass  http://livedukaan_nextjs;
        expires     365d;
        add_header  Cache-Control "public, immutable";
        access_log  off;
    }

    # Security headers
    add_header X-Frame-Options        "SAMEORIGIN"   always;
    add_header X-Content-Type-Options "nosniff"      always;
    add_header Referrer-Policy        "strict-origin" always;
}
NGXEOF

# Enable sites, disable default
ln -sf /etc/nginx/sites-available/livedukaan-backend  /etc/nginx/sites-enabled/
ln -sf /etc/nginx/sites-available/livedukaan-frontend /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

nginx -t || die "Nginx config test failed"
systemctl restart nginx
ok "Nginx configured and restarted"

# ─────────────────────────────────────────────────────────────
banner "[11/13] SSL — Let's Encrypt Certificates"
# ─────────────────────────────────────────────────────────────
info "Obtaining SSL for $BACKEND_DOMAIN ..."
certbot --nginx -d "$BACKEND_DOMAIN" \
  --non-interactive --agree-tos \
  --email "$ADMIN_EMAIL" --redirect \
  || warn "SSL for $BACKEND_DOMAIN failed. Check DNS and retry: certbot --nginx -d $BACKEND_DOMAIN"

info "Obtaining SSL for $FRONTEND_DOMAIN ..."
certbot --nginx -d "$FRONTEND_DOMAIN" \
  --non-interactive --agree-tos \
  --email "$ADMIN_EMAIL" --redirect \
  || warn "SSL for $FRONTEND_DOMAIN failed. Check DNS and retry: certbot --nginx -d $FRONTEND_DOMAIN"

ok "SSL certificates installed"

# ─────────────────────────────────────────────────────────────
banner "[12/13] UFW Firewall"
# ─────────────────────────────────────────────────────────────
ufw --force reset &>/dev/null
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp    comment "SSH"
ufw allow 80/tcp    comment "HTTP"
ufw allow 443/tcp   comment "HTTPS"
ufw --force enable
ok "Firewall: SSH + HTTP + HTTPS allowed"

# ─────────────────────────────────────────────────────────────
banner "[13/13] Auto-Maintenance Jobs (Cron)"
# ─────────────────────────────────────────────────────────────
# SSL auto-renewal + nginx reload
(crontab -l 2>/dev/null | grep -v certbot; \
 echo "0 3 * * * /usr/bin/certbot renew --quiet && systemctl reload nginx") | crontab -

# Weekly log rotation (keep 30 days)
(crontab -l 2>/dev/null | grep -v "livedukaan_log"; \
 echo "0 2 * * 0 find ${LOG_DIR} -name '*.log' -mtime +30 -delete  # livedukaan_log_rotation") | crontab -

# Weekly DB backup to /var/backups/livedukaan/
mkdir -p /var/backups/livedukaan
(crontab -l 2>/dev/null | grep -v "livedukaan_db_backup"; \
 echo "30 2 * * 0 pg_dump -U ${DB_USER} ${DB_NAME} > /var/backups/livedukaan/db_\$(date +\%Y\%m\%d).sql && find /var/backups/livedukaan -name 'db_*.sql' -mtime +90 -delete  # livedukaan_db_backup") | crontab -
ok "Cron jobs: SSL renewal, log rotation, weekly DB backup"

# ── Final health check ────────────────────────────────────────
echo ""
sleep 3
BACKEND_OK=false; FRONTEND_OK=false
curl -sf "http://localhost/api/auth/login/" -o /dev/null    && BACKEND_OK=true  || true
curl -sf "http://127.0.0.1:3000/"          -o /dev/null    && FRONTEND_OK=true || true

echo -e "\n${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BOLD}${GREEN}  ✅  DEPLOYMENT COMPLETE${NC}"
echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "  ${BOLD}URLs${NC}"
echo -e "  Frontend   : ${CYAN}https://$FRONTEND_DOMAIN${NC}"
echo -e "  Backend API: ${CYAN}https://$BACKEND_DOMAIN/api/${NC}"
echo -e "  API Docs   : ${CYAN}https://$BACKEND_DOMAIN/api/docs/${NC}"
echo -e "  Django Admin: ${CYAN}https://$BACKEND_DOMAIN/admin/${NC}"
echo ""
echo -e "  ${BOLD}Default Login${NC}"
echo -e "  Username: ${YELLOW}admin${NC}   Password: ${YELLOW}TCAgro@12345${NC}"
echo ""
echo -e "  ${BOLD}Health Check${NC}"
$BACKEND_OK  && echo -e "  Backend  : ${GREEN}✓ Responding${NC}" \
             || echo -e "  Backend  : ${YELLOW}⚠ Check logs: journalctl -u livedukaan-backend -n 30${NC}"
$FRONTEND_OK && echo -e "  Frontend : ${GREEN}✓ Responding${NC}" \
             || echo -e "  Frontend : ${YELLOW}⚠ Check logs: pm2 logs livedukaan-frontend${NC}"
echo ""
echo -e "  ${BOLD}Key Commands${NC}"
echo -e "  systemctl status livedukaan-backend     # backend status"
echo -e "  journalctl -u livedukaan-backend -f     # backend live log"
echo -e "  pm2 status                              # frontend status"
echo -e "  pm2 logs livedukaan-frontend            # frontend live log"
echo -e "  bash $INSTALL_ROOT/deployment/update.sh # deploy new code"
echo -e "${BOLD}${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
