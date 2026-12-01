#!/bin/sh
# Prueba supabase/schema.sql en Postgres 16 + PostgREST (Docker), sin Supabase:
# - actualiza una base con el esquema anterior (clave solo en "id") a la clave (user_id, id);
# - dos cuentas pueden guardar y restaurar movimientos con el mismo id (IYG-HAL-87);
# - cada cuenta ve solo lo suyo y sin login no se ve nada; el esquema se puede correr dos veces.
# Uso: sh qa/e2e-base/prueba.sh [archivo-del-esquema-anterior]
set -e
D="$(cd "$(dirname "$0")" && pwd)"; RAIZ="$D/../.."
R=iygbase; PG=$(openssl rand -hex 12); JWT=$(openssl rand -hex 32)
limpiar() { docker rm -f $R-db $R-rest >/dev/null 2>&1; docker network rm $R >/dev/null 2>&1 || true; }
trap limpiar EXIT; limpiar
docker network create $R >/dev/null
docker run -d --name $R-db --network $R -e POSTGRES_PASSWORD=$PG postgres:16-alpine >/dev/null
until docker exec $R-db pg_isready -U postgres -h 127.0.0.1 >/dev/null 2>&1; do sleep 1; done; sleep 1
sql() { docker exec -i $R-db psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"; }
sql -v pg=$PG < "$D/auth-minimo.sql"
A=11111111-1111-1111-1111-111111111111; B=22222222-2222-2222-2222-222222222222
sql -c "INSERT INTO auth.users VALUES ('$A','a@x.com'),('$B','b@x.com')"
if [ -n "$1" ]; then
  sql < "$1"
  sql -c "INSERT INTO public.transactions (id,user_id,date,type,amount) VALUES ('tx-1','$A','2026-11-01','ingreso',100)"
  echo "Base con el esquema anterior: clave = $(sql -tAc "SELECT string_agg(a.attname, ',') FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) WHERE i.indrelid='public.transactions'::regclass AND i.indisprimary")"
fi
sql < "$RAIZ/supabase/schema.sql"
sql < "$RAIZ/supabase/schema.sql"   # se puede volver a correr
docker run -d --name $R-rest --network $R -p 127.0.0.1:9994:3000 \
  -e PGRST_DB_URI="postgres://authenticator:$PG@$R-db:5432/postgres" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$JWT postgrest/postgrest:v12.2.12 >/dev/null
until curl -sf http://127.0.0.1:9994/ >/dev/null 2>&1; do sleep 1; done
JWT=$JWT A=$A B=$B ANTERIOR="${1:+si}" node "$D/prueba-api.cjs"
