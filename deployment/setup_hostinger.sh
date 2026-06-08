#!/bin/bash
# ============================================================
# Live Dukaan — Hostinger VPS Deployment Script
# Run as root on a fresh Ubuntu 22.04 VPS
# Domains: backend → livedukaan.server.tcagro.com
#          frontend → livedukaan.tcagro.com
# ============================================================

set -e
echo "========================================"
echo "  Live Dukaan — Hostinger VPS Setup"
echo "  Tiera & Cielo Agro Private Limited"
echo "========================================"

# ─── Variables ───────────────────────────────────────────────
DB_NAME="livedukaan_db"
DB_USER="tcagro_live_dukaan"
DB_PASS="TCAgro@12345"
BACKEND_DIR="/var/www/livedukaan/backend"
FRONTEND_DIR="/var/www/livedukaan/frontend"
MEDIA_DIR="/var/www/livedukaan/media"
BACKEND_DOMAIN="livedukaan.server.tcagro.com"
FRONTEND_DOMAIN="livedukaan.tcagro.com"

# ─── 1. System Update ────────────────────────────────────────
echo "[1/12] Updating system..."
apt update && apt upgrade -y
apt install -y python3-pip python3-venv python3-dev build-essential \
    libpq-dev postgresql postgresql-contrib nginx certbot \
    python3-certbot-nginx curl git nodejs npm ufw

# ─── 2. Install Node.js 20 ───────────────────────────────────
echo "[2/12] Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
npm install -g pm2

# ─── 3. PostgreSQL Setup ─────────────────────────────────────
echo "[3/12] Setting up PostgreSQL..."
systemctl start postgresql
systemctl enable postgresql

sudo -u postgres psql << SQLEOF
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '$DB_USER') THEN
    CREATE ROLE $DB_USER WITH LOGIN PASSWORD '$DB_PASS';
  END IF;
END \$\$;
CREATE DATABASE $DB_NAME OWNER $DB_USER;
GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;
\c $DB_NAME
GRANT ALL ON SCHEMA public TO $DB_USER;
SQLEOF
echo "PostgreSQL configured ✓"

# ─── 4. Directory Setup ──────────────────────────────────────
echo "[4/12] Creating directories..."
mkdir -p $BACKEND_DIR $FRONTEND_DIR $MEDIA_DIR
mkdir -p /var/log/livedukaan

# ─── 5. Backend Setup ────────────────────────────────────────
echo "[5/12] Setting up Django backend..."

# Copy backend files (assumes you uploaded them)
if [ -d "/tmp/livedukaan/backend" ]; then
    cp -r /tmp/livedukaan/backend/* $BACKEND_DIR/
else
    echo "Please upload backend files to /tmp/livedukaan/backend/"
    exit 1
fi

cd $BACKEND_DIR

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt gunicorn

# Write production .env
cat > $BACKEND_DIR/.env << ENV
SECRET_KEY=livedukaan-tcagro-super-secret-production-key-$(openssl rand -hex 16)
DEBUG=False
ALLOWED_HOSTS=$BACKEND_DOMAIN,localhost,127.0.0.1
DATABASE_URL=postgresql://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME
USE_SQLITE=False
CORS_ALLOWED_ORIGINS=https://$FRONTEND_DOMAIN,http://$FRONTEND_DOMAIN
MEDIA_URL=/media/
MEDIA_ROOT=$MEDIA_DIR
ENV

# Run migrations and seed
python manage.py migrate
python manage.py seed_data
python manage.py collectstatic --noinput

chown -R www-data:www-data $BACKEND_DIR $MEDIA_DIR
chmod -R 755 $MEDIA_DIR

deactivate
echo "Django backend ready ✓"

# ─── 6. Gunicorn Service ─────────────────────────────────────
echo "[6/12] Creating Gunicorn systemd service..."
cat > /etc/systemd/system/livedukaan-backend.service << SVCEOF
[Unit]
Description=Live Dukaan Django Backend
After=network.target postgresql.service

[Service]
Type=notify
User=www-data
Group=www-data
WorkingDirectory=$BACKEND_DIR
Environment="DJANGO_SETTINGS_MODULE=config.settings"
ExecStart=$BACKEND_DIR/venv/bin/gunicorn \\
    --workers 4 \\
    --worker-class sync \\
    --bind unix:/run/livedukaan-backend.sock \\
    --access-logfile /var/log/livedukaan/access.log \\
    --error-logfile /var/log/livedukaan/error.log \\
    --timeout 120 \\
    config.wsgi:application
ExecReload=/bin/kill -s HUP \$MAINPID
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
SVCEOF

systemctl daemon-reload
systemctl enable livedukaan-backend
systemctl start livedukaan-backend
echo "Gunicorn service started ✓"

# ─── 7. Frontend Build ───────────────────────────────────────
echo "[7/12] Building Next.js frontend..."

if [ -d "/tmp/livedukaan/frontend" ]; then
    cp -r /tmp/livedukaan/frontend/* $FRONTEND_DIR/
else
    echo "Please upload frontend files to /tmp/livedukaan/frontend/"
    exit 1
fi

cd $FRONTEND_DIR

# Write production env
cat > $FRONTEND_DIR/.env.production << FENV
NEXT_PUBLIC_API_URL=https://$BACKEND_DOMAIN
NEXT_PUBLIC_APP_NAME=Live Dukaan
NEXT_PUBLIC_COMPANY=Tiera & Cielo Agro Private Limited
FENV

npm install
npm run build

# ─── 8. PM2 Process ──────────────────────────────────────────
echo "[8/12] Starting frontend with PM2..."
cat > $FRONTEND_DIR/ecosystem.config.js << PM2EOF
module.exports = {
  apps: [{
    name: 'livedukaan-frontend',
    script: '$FRONTEND_DIR/.next/standalone/server.js',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
      HOSTNAME: '127.0.0.1'
    },
    instances: 2,
    exec_mode: 'cluster',
    error_file: '/var/log/livedukaan/frontend-error.log',
    out_file: '/var/log/livedukaan/frontend-out.log',
    max_memory_restart: '500M'
  }]
}
PM2EOF

pm2 start $FRONTEND_DIR/ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root | tail -1 | bash
echo "PM2 frontend started ✓"

# ─── 9. Nginx Config ─────────────────────────────────────────
echo "[9/12] Configuring Nginx..."

cat > /etc/nginx/sites-available/livedukaan-backend << NGXEOF
server {
    listen 80;
    server_name $BACKEND_DOMAIN;

    client_max_body_size 20M;

    location /media/ {
        alias $MEDIA_DIR/;
        expires 30d;
        add_header Cache-Control "public, no-transform";
    }

    location /static/ {
        alias $BACKEND_DIR/staticfiles/;
        expires 30d;
    }

    location / {
        proxy_pass http://unix:/run/livedukaan-backend.sock;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120;
    }
}
NGXEOF

cat > /etc/nginx/sites-available/livedukaan-frontend << NGXEOF
server {
    listen 80;
    server_name $FRONTEND_DOMAIN;

    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
    }
}
NGXEOF

ln -sf /etc/nginx/sites-available/livedukaan-backend /etc/nginx/sites-enabled/
ln -sf /etc/nginx/sites-available/livedukaan-frontend /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

nginx -t && systemctl restart nginx
echo "Nginx configured ✓"

# ─── 10. SSL Certificates ────────────────────────────────────
echo "[10/12] Obtaining SSL certificates..."
certbot --nginx -d $BACKEND_DOMAIN --non-interactive --agree-tos --email admin@tcagro.com --redirect
certbot --nginx -d $FRONTEND_DOMAIN --non-interactive --agree-tos --email admin@tcagro.com --redirect
echo "SSL certificates installed ✓"

# ─── 11. Firewall ────────────────────────────────────────────
echo "[11/12] Configuring UFW firewall..."
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
echo "Firewall configured ✓"

# ─── 12. Auto-renew SSL ──────────────────────────────────────
echo "[12/12] Setting up SSL auto-renewal..."
(crontab -l 2>/dev/null; echo "0 12 * * * /usr/bin/certbot renew --quiet && systemctl reload nginx") | crontab -
echo "Auto-renewal configured ✓"

echo ""
echo "========================================"
echo "  ✅ Deployment Complete!"
echo "========================================"
echo ""
echo "  Backend API:  https://$BACKEND_DOMAIN"
echo "  Frontend:     https://$FRONTEND_DOMAIN"
echo "  Django Admin: https://$BACKEND_DOMAIN/admin"
echo "  API Docs:     https://$BACKEND_DOMAIN/api/docs"
echo ""
echo "  Admin login: admin / TCAgro@12345"
echo ""
echo "  Useful commands:"
echo "  systemctl status livedukaan-backend"
echo "  pm2 status"
echo "  pm2 logs livedukaan-frontend"
echo "  journalctl -u livedukaan-backend -f"
echo "========================================"
