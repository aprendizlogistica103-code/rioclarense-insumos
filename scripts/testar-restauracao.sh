#!/bin/sh
# Restores to an isolated temporary DB. Never overwrites the production DB.
set -eu
if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
    echo 'Uso: sh scripts/testar-restauracao.sh backups/arquivo.dump' >&2
    exit 1
fi
name="restore_test_$(date -u +%Y%m%d%H%M%S)"
cleanup() { docker compose exec -T db dropdb -U postgres --if-exists "$name"; }
trap cleanup EXIT HUP INT TERM
docker compose exec -T db createdb -U postgres -O insumos "$name"
docker compose exec -T db pg_restore -U postgres --role=insumos --dbname="$name" --no-owner --no-acl --exit-on-error --single-transaction < "$1"
docker compose exec -T db psql -U postgres -d "$name" -v ON_ERROR_STOP=1 -c 'SELECT count(*) AS movimentos_restaurados FROM movements; SELECT count(*) AS historico_restaurado FROM history; SELECT count(*) AS usuarios_restaurados FROM users;'
echo 'Copia restaurada e consultada em banco temporario. Banco principal nao foi alterado.'
