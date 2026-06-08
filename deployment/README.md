# Live Dukaan — Deployment Guide
## Tiera & Cielo Agro Private Limited

Source: **https://github.com/rahulpal73071/livedukaan**

---

## 🌐 Production — Hostinger VPS (One Command)

### Prerequisites — DNS Records
Set these **before** running the script (SSL will fail without propagated DNS):

| Type | Name | Value |
|------|------|-------|
| A | `livedukaan.server.tcagro.com` | YOUR VPS IP |
| A | `livedukaan.tcagro.com` | YOUR VPS IP |

---

### First-Time Deployment

SSH into your VPS as root, then run:

```bash
# Download and run the deployment script directly from GitHub
curl -fsSL https://raw.githubusercontent.com/rahulpal73071/livedukaan/main/deployment/setup_hostinger.sh | bash
```

Or if you prefer to inspect first:

```bash
curl -fsSL https://raw.githubusercontent.com/rahulpal73071/livedukaan/main/deployment/setup_hostinger.sh -o setup.sh
chmod +x setup.sh
bash setup.sh
```

The script (~5–10 min) automatically:
1. Updates the system & installs all packages
2. Clones `github.com/rahulpal73071/livedukaan` (branch: `main`)
3. Creates PostgreSQL database `livedukaan_db` with user `tcagro_live_dukaan`
4. Creates Python venv, installs packages, runs migrations, seeds data
5. Configures Gunicorn as a systemd service
6. Builds Next.js production bundle
7. Starts frontend with PM2 (2 cluster instances)
8. Configures Nginx as reverse proxy for both domains
9. Obtains free SSL certificates (Let's Encrypt)
10. Sets up UFW firewall (SSH + HTTP + HTTPS only)
11. Schedules cron jobs: SSL renewal, log rotation, weekly DB backup

---

### After Deployment — Default Credentials

| Field | Value |
|-------|-------|
| URL | https://livedukaan.tcagro.com |
| Admin username | `admin` |
| Admin password | `TCAgro@12345` |
| Django Admin | https://livedukaan.server.tcagro.com/admin/ |
| API Docs | https://livedukaan.server.tcagro.com/api/docs/ |

---

## 🔄 Updating After a Code Push to GitHub

After you push new code to `main`, SSH into the VPS and run:

```bash
# Update both backend and frontend (default)
bash /var/www/livedukaan/deployment/update.sh

# Update backend only
bash /var/www/livedukaan/deployment/update.sh --backend-only

# Update frontend only
bash /var/www/livedukaan/deployment/update.sh --frontend-only

# Deploy a specific branch
bash /var/www/livedukaan/deployment/update.sh --branch=feature/my-branch
```

The update script:
- Clones the latest commit from GitHub
- Syncs files (never overwrites `.env` or media uploads)
- Runs `migrate` and `collectstatic` for backend
- Rebuilds Next.js for frontend
- Does a **zero-downtime reload** of Gunicorn and PM2

---

## 🖥️ Local Development (SQLite — no Docker needed)

### Terminal 1 — Backend
```bash
cd backend
cp .env.local .env
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data
python manage.py runserver 0.0.0.0:8000
```
- API: http://localhost:8000/api/
- Docs: http://localhost:8000/api/docs/
- Admin: http://localhost:8000/admin/ — `admin / TCAgro@12345`

### Terminal 2 — Frontend
```bash
cd frontend
npm install
npm run dev
```
- App: http://localhost:3000

---

## 🛠️ Management Cheatsheet

```bash
# ── Backend ──────────────────────────────────────────────────
systemctl status livedukaan-backend      # service status
systemctl restart livedukaan-backend     # restart
systemctl reload livedukaan-backend      # zero-downtime reload
journalctl -u livedukaan-backend -f      # live logs
tail -f /var/log/livedukaan/error.log    # gunicorn error log

# ── Frontend ─────────────────────────────────────────────────
pm2 status                               # process status
pm2 restart livedukaan-frontend          # restart
pm2 reload livedukaan-frontend           # zero-downtime reload
pm2 logs livedukaan-frontend             # live logs
pm2 monit                                # real-time dashboard

# ── Django management ────────────────────────────────────────
cd /var/www/livedukaan/backend
source venv/bin/activate
python manage.py createsuperuser         # create another admin
python manage.py shell                   # Django shell
python manage.py migrate                 # run new migrations
python manage.py collectstatic           # refresh static files
deactivate

# ── Database ─────────────────────────────────────────────────
# Backup
pg_dump -U tcagro_live_dukaan livedukaan_db > backup_$(date +%Y%m%d).sql

# Restore
psql -U tcagro_live_dukaan livedukaan_db < backup_20250601.sql

# Connect to DB shell
sudo -u postgres psql -d livedukaan_db

# ── Nginx ─────────────────────────────────────────────────────
nginx -t                                 # test config
systemctl reload nginx                   # reload config
cat /etc/nginx/sites-available/livedukaan-backend
cat /etc/nginx/sites-available/livedukaan-frontend

# ── SSL ───────────────────────────────────────────────────────
certbot renew --dry-run                  # test renewal
certbot certificates                     # list certificates
```

---

## 📁 Production Directory Layout

```
/var/www/livedukaan/
├── backend/           # Django source + venv (cloned from GitHub)
│   ├── venv/          # Python virtual environment (NOT in git)
│   ├── staticfiles/   # collectstatic output (served by Nginx)
│   └── .env           # production secrets (generated by script, NOT in git)
├── frontend/          # Next.js source + build (cloned from GitHub)
│   ├── .next/         # build output (served via PM2)
│   └── .env.production  # generated by script
└── media/             # user-uploaded product images (persistent)

/var/log/livedukaan/
├── access.log         # Gunicorn access log
├── error.log          # Gunicorn error log
├── frontend-out.log   # PM2 stdout
└── frontend-error.log # PM2 stderr

/var/backups/livedukaan/
└── db_YYYYMMDD.sql    # weekly automated DB backups (90-day retention)
```

---

## 🔐 Database Credentials (Production)

| Field | Value |
|-------|-------|
| Database | `livedukaan_db` |
| Username | `tcagro_live_dukaan` |
| Password | `TCAgro@12345` |
| Host | `localhost` |
| Port | `5432` |

---

## 🚨 Troubleshooting

| Symptom | Fix |
|---------|-----|
| 502 Bad Gateway | `systemctl restart livedukaan-backend` then check `journalctl -u livedukaan-backend -n 40` |
| Frontend blank | `pm2 logs livedukaan-frontend` — usually a failed build |
| SSL cert error | Ensure DNS is propagated, then `certbot --nginx -d livedukaan.tcagro.com` |
| DB connection refused | `systemctl start postgresql` |
| Migration error | `python manage.py migrate --run-syncdb` in venv |
| Static files 404 | `python manage.py collectstatic --noinput` then `systemctl reload nginx` |
