FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN DJANGO_SECRET_KEY=build python manage.py collectstatic --noinput
ENV FISCAL_DB_PATH=/dados/db.sqlite3 ITAIPU_PDF_DIR=/dados/itaipu DJANGO_DEBUG=0
EXPOSE 8000
CMD ["sh", "deploy/entrypoint.sh"]
