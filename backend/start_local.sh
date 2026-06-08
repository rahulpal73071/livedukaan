#!/bin/bash
echo "Starting Live Dukaan Backend (Local)..."
cp .env.local .env
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data
python manage.py collectstatic --noinput
python manage.py runserver 0.0.0.0:8000
