#!/usr/bin/env bash
# Restaura una copia en un proyecto de Supabase NUEVO, con las migraciones ya
# aplicadas (npx supabase db push) y sin datos. Uso:
#   SUPABASE_DB_URL="postgresql://..." ./scripts/restore.sh backups/archivo.dump
set -euo pipefail
: "${SUPABASE_DB_URL:?Definí SUPABASE_DB_URL con el proyecto de destino}"
file="${1:?Indicá el archivo .dump}"
n=$(psql "$SUPABASE_DB_URL" -Atc "select count(*) from public.businesses")
if [ "$n" != "0" ]; then echo "El destino ya tiene $n negocios. Se cancela para no mezclar datos." >&2; exit 1; fi
# "replica" evita que los disparadores dupliquen perfiles durante la carga.
# Todo va en una sola transacción: si algo falla, el destino queda como estaba.
{
  echo "set session_replication_role = replica;"
  pg_restore --data-only --no-owner -n auth -t users -t identities -f - "$file"
  pg_restore --data-only --no-owner -n public -f - "$file"
} | psql "$SUPABASE_DB_URL" -q -v ON_ERROR_STOP=1 --single-transaction > /dev/null
psql "$SUPABASE_DB_URL" -c "select (select count(*) from auth.users) cuentas, (select count(*) from public.businesses) negocios, (select count(*) from public.orders) pedidos"
