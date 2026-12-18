#!/bin/sh
# Applies any new database migrations, then starts the server.
# SEED_DEMO_DATA=true loads the demo data into an EMPTY database on first start (demos only).
set -e
npx prisma migrate deploy --schema prisma/postgres/schema.prisma
if [ "$SEED_DEMO_DATA" = "true" ]; then
  COUNT=$(node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.product.count().then(n=>{console.log(n);return p.\$disconnect()})")
  if [ "$COUNT" = "0" ]; then
    echo "[entrypoint] Empty database: loading demo data"
    npx tsx prisma/seed.ts
  fi
fi
exec "$@"
