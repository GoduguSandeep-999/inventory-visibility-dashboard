# ─────────────────────────────────────────────────────────────
# Inventory Visibility Dashboard: production image (Phase 2)
# One container runs the API and serves the built web app. Database: PostgreSQL.
# Build:  docker build -t ivd .
# Run:    see docker-compose.yml and docs/DEPLOYMENT.md
# ─────────────────────────────────────────────────────────────

# 1. Install dependencies and build both workspaces.
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY scripts scripts
COPY server/prisma server/prisma
# Skip install scripts (the root one creates a dev .env): production settings come from the environment.
RUN npm ci --ignore-scripts
COPY . .
# The Prisma client must be generated for PostgreSQL, not SQLite.
RUN cd server && npx prisma generate --schema prisma/postgres/schema.prisma && cd .. \
 && npm run build -w server \
 && npm run build -w client \
 && mkdir -p server/node_modules

# 2. Runtime image: compiled server, built client, dependencies, Prisma CLI for migrations.
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl curl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    API_PORT=4000 \
    CLIENT_DIST=/app/client/dist
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/package.json /app/server/tsconfig.json server/
COPY --from=build /app/server/node_modules server/node_modules
COPY --from=build /app/server/dist server/dist
# src is only needed by the optional demo seed (SEED_DEMO_DATA=true).
COPY --from=build /app/server/src server/src
COPY --from=build /app/server/prisma server/prisma
COPY --from=build /app/client/dist client/dist
COPY deploy/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
# The app's files stay owned by root: the app user can read and run them but not change them, and the
# image does not carry a second, re-owned copy of node_modules (about 460 MB). At run time the app
# writes only to /tmp and its home directory (npm and tsx caches).
USER node
WORKDIR /app/server
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://localhost:4000/api/health || exit 1
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
