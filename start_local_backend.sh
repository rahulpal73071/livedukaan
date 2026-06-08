#!/bin/bash
echo "Starting Live Dukaan Backend (Local - SQLite)..."
cd "$(dirname "$0")/backend"
cp .env.local .env
pip install -r requirements.txt -q
python manage.py migrate --run-syncdb
python manage.py seed_data 2>/dev/null || true
python manage.py collectstatic --noinput -v 0
echo ""
echo "✅ Backend ready!"
echo "   API:   http://localhost:8000/api/"
echo "   Docs:  http://localhost:8000/api/docs/"
echo "   Admin: http://localhost:8000/admin/  (admin / TCAgro@12345)"
echo ""
python manage.py runserver 0.0.0.0:8000
