#!/bin/sh
# Nightly PostgreSQL backup (Phase 2): one compressed dump a day at about 02:00 (container time, UTC),
# plus one the first time the service starts (Compose starts it once the app is healthy, so the tables
# exist). Dumps older than BACKUP_KEEP_DAYS are removed.
# Restore: see docs/DEPLOYMENT.md "Backups and restore".
set -e
KEEP=${BACKUP_KEEP_DAYS:-14}
# Stop at once when the container is stopped (Docker sends SIGINT for this image). A dump that is
# running finishes first: the shell acts on the signal when the current command is done.
trap 'echo "[backup] stopping"; exit 0' INT TERM
echo "[backup] started; keeping $KEEP days of dumps in /backups"
while true; do
  NOW=$(date +%H%M)
  if [ "$NOW" = "0200" ] || [ ! -f /backups/.first-done ]; then
    FILE="/backups/ivd-$(date +%Y%m%d-%H%M).sql.gz"
    if pg_dump --no-owner | gzip > "$FILE.tmp"; then
      mv "$FILE.tmp" "$FILE"
      touch /backups/.first-done
      echo "[backup] wrote $FILE ($(du -h "$FILE" | cut -f1))"
    else
      rm -f "$FILE.tmp"
      echo "[backup] FAILED at $(date)" >&2
    fi
    find /backups -name 'ivd-*.sql.gz' -mtime +"$KEEP" -delete
    sleep 61 &
    wait $!
  fi
  # Sleep in the background and wait for it: a stop signal ends a wait at once, a plain sleep only
  # when the sleep is over.
  sleep 30 &
  wait $!
done
