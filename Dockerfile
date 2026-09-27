# syntax=docker/dockerfile:1

# Multi-stage build (ticket 06) producing a slim Node runtime image from Next's
# standalone output. The app is built *inside* Linux here so the traced
# better-sqlite3 native binary matches the runtime platform (ADR-0002).

# Debian 13 (trixie) ships GLIBC 2.41; better-sqlite3's prebuilt binary needs
# >= 2.38, so the older bookworm-slim image cannot load it. The major version
# tracks .nvmrc / package.json "engines" so the image builds and runs on the
# same Node the app is developed and tested against.
ARG NODE_VERSION=26-trixie-slim

# --- deps: install dependencies (with build tools for the native SQLite module).
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
# python3/make/g++ let better-sqlite3 compile if no prebuilt binary is available.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
# Pin pnpm to the version that produced the committed lockfile, so the image
# resolves dependencies exactly as the host does (a newer pnpm changes install
# defaults and would reject the frozen lockfile). Keep this in lockstep with
# package.json's "packageManager" field, which pins the same version on hosts.
# Installed via npm, not corepack: corepack was unbundled from Node and is absent
# from the node:26 images.
RUN npm i -g pnpm@11.20.0
COPY package.json pnpm-lock.yaml ./
# Image-only pnpm settings (never committed, so host/CI installs are unaffected):
#  - minimumReleaseAge: 0 waives pnpm's time-gate — this installs the exact,
#    already-accepted frozen lockfile, where the gate only breaks the build when a
#    pinned dep was published within the last day.
#  - strictDepBuilds: false demotes pnpm's blocked-build-scripts error to a warning.
#    Our native modules (better-sqlite3, sharp) ship prebuilt binaries inside their
#    packages, so no install script needs to run for them to load at runtime.
RUN printf 'minimumReleaseAge: 0\nstrictDepBuilds: false\n' > pnpm-workspace.yaml
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile \
  && rm -f pnpm-workspace.yaml

# --- build: compile the Next app into .next/standalone.
FROM node:${NODE_VERSION} AS build
WORKDIR /app
RUN npm i -g pnpm@11.20.0
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# db/client.ts opens the DB at import time, and Next's build imports every route
# module - including force-dynamic ones - to collect page data. :memory: keeps that
# hermetic: each build worker gets its own isolated DB instead of touching a shared
# on-disk file, same as the tests already use.
ENV DATABASE_URL=:memory:
RUN pnpm build

# --- runner: minimal image with only what the server needs at runtime.
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
  PORT=3000 \
  HOSTNAME=0.0.0.0 \
  # SQLite file lives on a mounted volume so data survives container restarts.
  DATABASE_URL=/data/climbs.db

# The standalone server, its static assets, public files, and the migrations folder.
# Migrations are applied by the separate `:migrator` init container; the app only
# checks at startup that they were applied (src/db/client.ts).
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle

# Run as the unprivileged `node` user and give it the data volume.
RUN mkdir -p /data && chown -R node:node /data /app
USER node
VOLUME ["/data"]
EXPOSE 3000

CMD ["node", "server.js"]
