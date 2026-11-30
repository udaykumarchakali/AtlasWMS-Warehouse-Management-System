#!/usr/bin/env bash
# Render build script for the Django REST Framework backend.
# Installs dependencies, collects static files, runs database migrations,
# initializes the 25 warehouse locations & shuttles, and optionally seeds demo users.

set -o errexit

pip install --upgrade pip
pip install -r requirements.txt

python manage.py collectstatic --noinput
python manage.py makemigrations --noinput
python manage.py migrate --noinput
python manage.py init_shuttles

if [ "${SEED_SAMPLE_PALLETS:-false}" = "true" ]; then
  python manage.py init_warehouse --with-sample-pallets
else
  python manage.py init_warehouse
fi

if [ "${SEED_DEMO_USERS:-false}" = "true" ]; then
  python manage.py create_demo_users
fi
