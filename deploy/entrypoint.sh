#!/bin/sh
set -e
mkdir -p /dados
# Primeira subida: copia o banco de demonstração para o volume. Depois disso o banco do volume é o que vale.
if [ ! -f "$FISCAL_DB_PATH" ]; then
  gunzip -c deploy/db-demo.sqlite3.gz > "$FISCAL_DB_PATH"
fi
python manage.py migrate --noinput
exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 2 --timeout 60
