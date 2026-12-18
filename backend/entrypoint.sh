#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "Applying database migrations..."
  python manage.py migrate --noinput
  echo "Collecting static files..."
  python manage.py collectstatic --noinput
fi

if [ "${CREATE_DEMO_USER:-false}" = "true" ] && [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "Ensuring fictitious demo account exists..."
  python manage.py create_demo_user
fi

exec "$@"
