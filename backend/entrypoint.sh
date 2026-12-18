#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "Applying database migrations..."
  python manage.py migrate --noinput
  echo "Collecting static files..."
  python manage.py collectstatic --noinput
fi

case "$(printf '%s' "${CREATE_DEMO_USER:-false}" | tr '[:upper:]' '[:lower:]')" in
  true|1|yes|on)
    if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
      echo "Ensuring fictitious demo account exists..."
      python manage.py create_demo_user
    fi
    ;;
esac

exec "$@"
