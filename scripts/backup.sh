#!/usr/bin/env bash
# Copia completa de la base (datos de NexoPanel y cuentas). Uso:
#   SUPABASE_DB_URL="postgresql://..." ./scripts/backup.sh [carpeta]
# La copia contiene datos personales: guardala cifrada y fuera del repositorio.
set -euo pipefail
: "${SUPABASE_DB_URL:?Definí SUPABASE_DB_URL (Supabase > Connect > Session pooler)}"
dir="${1:-backups}"
umask 077
mkdir -p "$dir"
file="$dir/nexopanel-$(date -u +%Y%m%dT%H%M%SZ).dump"
trap 'rm -f "$file.parcial"' EXIT
pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --schema=public --schema=app --schema=auth --file="$file.parcial"
pg_restore --list "$file.parcial" > /dev/null   # comprueba que se puede leer
mv "$file.parcial" "$file"
echo "Copia guardada en $file ($(du -h "$file" | cut -f1))"
