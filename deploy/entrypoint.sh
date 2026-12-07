#!/bin/sh
set -e
mkdir -p "$(dirname "$FISCAL_DB_PATH")"
DEMO=deploy/db-demo.sqlite3.gz
MARCA="$FISCAL_DB_PATH.demo-sha256"
VERSAO=$(sha256sum "$DEMO" | cut -d' ' -f1)
# O banco do volume vem do banco de demonstração da imagem. Quando a imagem traz um banco de
# demonstração diferente do que gerou o do volume, o do volume é trocado (o anterior fica guardado
# ao lado, com a data no nome). Sem isso, um volume antigo esconde os dados novos.
if [ ! -f "$FISCAL_DB_PATH" ] || [ "$(cat "$MARCA" 2>/dev/null)" != "$VERSAO" ]; then
  if [ -f "$FISCAL_DB_PATH" ]; then
    mv "$FISCAL_DB_PATH" "$FISCAL_DB_PATH.anterior-$(date +%Y%m%d-%H%M%S)"
  fi
  gunzip -c "$DEMO" > "$FISCAL_DB_PATH"
  echo "$VERSAO" > "$MARCA"
  echo "Banco de demonstração copiado para $FISCAL_DB_PATH (versão ${VERSAO%"${VERSAO#????????????}"})."
fi
python manage.py migrate --noinput
python manage.py shell -c "from obras.models import Obra; from itaipu.models import Instrumento; print(f'Banco em uso: {Obra.objects.count()} obras, {Instrumento.objects.count()} instrumentos da Itaipu.')"
exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 2 --timeout 60
