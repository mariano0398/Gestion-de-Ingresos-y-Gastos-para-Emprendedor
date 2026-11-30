#!/bin/sh
# Levanta un Supabase mínimo y real en Docker (Postgres 16 + GoTrue + PostgREST) para probar
# el login con 2FA. Escribe las claves en $SALIDA/claves.env. Bajar con: sh levantar.sh bajar
set -e
R=iyg2fa
if [ "$1" = bajar ]; then docker rm -f $R-db $R-auth $R-rest >/dev/null 2>&1; docker network rm $R >/dev/null 2>&1; exit 0; fi
SALIDA=${SALIDA:-$(mktemp -d)}
JWT=$(openssl rand -hex 32); PG=$(openssl rand -hex 12)
firmar() { node -e 'const c=require("crypto"),b=x=>Buffer.from(JSON.stringify(x)).toString("base64url");const h=b({alg:"HS256",typ:"JWT"}),p=b({role:process.argv[2],iss:"supabase",iat:1700000000,exp:2000000000});console.log(h+"."+p+"."+c.createHmac("sha256",process.argv[1]).update(h+"."+p).digest("base64url"))' "$JWT" "$1"; }
docker network create $R >/dev/null 2>&1 || true
D="$(dirname "$0")"
docker run -d --name $R-db --network $R -p 127.0.0.1:${DB_PORT:-9993}:5432 -e POSTGRES_PASSWORD=$PG postgres:16-alpine >/dev/null
until docker exec $R-db pg_isready -U postgres -h 127.0.0.1 >/dev/null 2>&1; do sleep 1; done; sleep 2
docker exec -i $R-db psql -q -v ON_ERROR_STOP=1 -v pg=$PG -U postgres -d postgres < "$D/roles.sql"
docker run -d --name $R-auth --network $R -p 127.0.0.1:9991:9999 \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:9990/auth/v1 \
  -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$PG@$R-db:5432/postgres" \
  -e GOTRUE_SITE_URL=${APP:-http://127.0.0.1:4173} -e GOTRUE_URI_ALLOW_LIST="${APP:-http://127.0.0.1:4173}/**" \
  -e GOTRUE_DISABLE_SIGNUP=false -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true \
  -e GOTRUE_JWT_SECRET=$JWT -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role \
  -e GOTRUE_RATE_LIMIT_VERIFY=1000 -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=1000 \
  ${GOTRUE_IMAGE:-supabase/gotrue:v2.174.0} >/dev/null
until curl -sf http://127.0.0.1:9991/health >/dev/null; do sleep 1; done
docker exec -i $R-db psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres < "$D/despues.sql"
docker exec -i $R-db psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres < "$D/../../supabase/schema.sql"
docker run -d --name $R-rest --network $R -p 127.0.0.1:9992:3000 \
  -e PGRST_DB_URI="postgres://authenticator:$PG@$R-db:5432/postgres" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$JWT postgrest/postgrest:v12.2.12 >/dev/null
umask 077
{ echo "ANON_KEY=$(firmar anon)"; echo "SERVICE_KEY=$(firmar service_role)"; } > "$SALIDA/claves.env"
echo "$SALIDA/claves.env"
