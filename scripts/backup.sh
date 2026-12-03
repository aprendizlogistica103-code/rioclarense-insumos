#!/bin/sh
set -eu
umask 077
mkdir -p /backups
while :; do
    stamp=$(date -u +%Y%m%dT%H%M%SZ)
    file="insumos-$stamp.dump"
    partial="/backups/.$file.partial"
    if pg_dump --format=custom --no-owner --no-acl --file="$partial" && pg_restore --list "$partial" >/dev/null; then
        mv "$partial" "/backups/$file"
        size=$(wc -c < "/backups/$file" | tr -d ' ')
        completed=$(date -u +%Y-%m-%dT%H:%M:%SZ)
        printf '{"last_success":"%s","file":"%s","size_bytes":%s}\n' "$completed" "$file" "$size" > /backups/.status.tmp
        chmod 644 /backups/.status.tmp
        mv /backups/.status.tmp /backups/status.json
        find /backups -type f -name 'insumos-*.dump' -mtime +13 -delete
        printf '[%s] Backup concluido: %s (%s bytes)\n' "$completed" "$file" "$size"
    else
        rm -f "$partial"
        printf '[ERRO] Backup falhou; copias anteriores foram preservadas.\n' >&2
    fi
    sleep 86400
done
