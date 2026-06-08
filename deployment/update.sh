#!/bin/bash
# Live Dukaan — Quick Update Script (run after changes)
set -e
BACKEND_DIR="/var/www/livedukaan/backend"
FRONTEND_DIR="/var/www/livedukaan/frontend"

echo "🔄 Updating Live Dukaan..."

# Update Backend
if [ -d "/tmp/livedukaan/backend" ]; then
  echo "Updating backend..."
  cp -r /tmp/livedukaan/backend/* $BACKEND_DIR/
  cd $BACKEND_DIR && source venv/bin/activate
  pip install -r requirements.txt -q
  python manage.py migrate
  python manage.py collectstatic --noinput
  deactivate
  systemctl restart livedukaan-backend
  echo "Backend updated ✓"
fi

# Update Frontend
if [ -d "/tmp/livedukaan/frontend" ]; then
  echo "Updating frontend..."
  cp -r /tmp/livedukaan/frontend/* $FRONTEND_DIR/
  cd $FRONTEND_DIR
  npm install -q
  npm run build
  pm2 restart livedukaan-frontend
  echo "Frontend updated ✓"
fi

echo "✅ Update complete!"
