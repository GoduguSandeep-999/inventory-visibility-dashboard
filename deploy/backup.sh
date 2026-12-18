#!/bin/sh
# Nightly PostgreSQL backup (Phase 2): one compressed dump a day at about 02:00 (container time),
# plus one when the container first starts. Dumps older than BACKUP_KEEP_DAYS are removed.
# Restore: see docs/DEPLOYMENT.md "Backups and restore".
set -e
KEEP=${BACKUP_KEEP_DAYS:-14}
echo "[backup] started; keeping $KEEP days of dumps in /backups"
while true; do
  NOW=$(date +%H%M)
  if [ "$NOW" = "0200" ] || [ ! -f /backups/.first-done ]; then
    FILE="/backups/ivd-$(date +%Y%m%d-%H%M).sql.gz"
    if pg_dump --no-owner | gzip > "$FILE.tmp"; then
      mv "$FILE.tmp" "$FILE"
      touch /backups/.first-done
      echo "[backup] wrote $FILE"
    else
      rm -f "$FILE.tmp"
      echo "[backup] FAILED at $(date)" >&2
    fi
    find /backups -name 'ivd-*.sql.gz' -mtime +"$KEEP" -delete
    sleep 61
  fi
  sleep 30
done
