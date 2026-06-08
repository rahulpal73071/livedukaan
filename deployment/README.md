# Live Dukaan — Deployment Guide
## Tiera & Cielo Agro Private Limited

---

## 🖥️ Local Development (SQLite)

### Backend
```bash
cd backend
pip install -r requirements.txt
cp .env.local .env
python manage.py migrate
python manage.py seed_data
python manage.py runserver 0.0.0.0:8000
```
Access: http://localhost:8000/api/docs/
Admin: http://localhost:8000/admin/ (admin / TCAgro@12345)

### Frontend
```bash
cd frontend
npm install
# .env.local already points to http://localhost:8000
npm run dev
```
Access: http://localhost:3000

---

## 🌐 Production Deployment (Hostinger VPS)

### Prerequisites
- Fresh Ubuntu 22.04 VPS on Hostinger
- DNS records pointing to your VPS IP:
  - `livedukaan.server.tcagro.com` → VPS IP
  - `livedukaan.tcagro.com` → VPS IP

### Step 1: Upload files to VPS
```bash
# From your local machine
scp -r livedukaan/ root@YOUR_VPS_IP:/tmp/
```

### Step 2: Run deployment script
```bash
ssh root@YOUR_VPS_IP
chmod +x /tmp/livedukaan/deployment/setup_hostinger.sh
bash /tmp/livedukaan/deployment/setup_hostinger.sh
```

### Step 3: Verify
- Backend API: https://livedukaan.server.tcagro.com/api/docs/
- Frontend: https://livedukaan.tcagro.com
- Admin: https://livedukaan.server.tcagro.com/admin/

---

## 🔑 Default Credentials
| Role  | Username | Password      |
|-------|----------|---------------|
| Admin | admin    | TCAgro@12345  |

---

## 🛠️ Management Commands

```bash
# Restart backend
systemctl restart livedukaan-backend
systemctl status livedukaan-backend

# View backend logs
journalctl -u livedukaan-backend -f
tail -f /var/log/livedukaan/error.log

# Restart frontend
pm2 restart livedukaan-frontend
pm2 logs livedukaan-frontend

# Django management
cd /var/www/livedukaan/backend
source venv/bin/activate
python manage.py createsuperuser
python manage.py shell
deactivate

# Database backup
pg_dump -U tcagro_live_dukaan livedukaan_db > backup_$(date +%Y%m%d).sql

# Update after code changes
bash /var/www/livedukaan/deployment/update.sh
```

---

## 📁 Production Directory Structure
```
/var/www/livedukaan/
├── backend/          # Django app + venv
├── frontend/         # Next.js build
└── media/            # Uploaded product images
```

## 🔒 Database Credentials (Production)
- DB Name: livedukaan_db
- DB User: tcagro_live_dukaan
- DB Password: TCAgro@12345
- Host: localhost
- Port: 5432
