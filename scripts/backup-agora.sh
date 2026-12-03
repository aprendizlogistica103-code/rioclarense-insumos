#!/bin/sh
set -eu
stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="backups/insumos-manual-$stamp.dump"
mkdir -p backups
umask 077
docker compose exec -T db sh -c 'PGPASSWORD="$APP_DB_PASSWORD" pg_dump -h 127.0.0.1 -U insumos -d insumos -Fc --no-owner --no-acl' > "$file.partial"
docker compose exec -T db pg_restore --list < "$file.partial" > /dev/null
mv "$file.partial" "$file"
echo "Backup criado em $file. Copie-o para armazenamento externo protegido."
