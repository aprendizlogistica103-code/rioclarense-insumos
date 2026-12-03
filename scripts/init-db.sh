#!/bin/sh
set -eu
# App role owns only its application database; it is not a cluster superuser.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres --set=app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE insumos LOGIN PASSWORD :'app_password';
CREATE DATABASE insumos OWNER insumos;
SQL
