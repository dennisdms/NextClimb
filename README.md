# Rockclimbing Tracker

A personal, mobile-first PWA for logging indoor climbs and tracking progress.
Next.js + SQLite (Drizzle). See [CONTEXT.md](CONTEXT.md) and [docs/adr/](docs/adr/)
for the domain model and design decisions.

## Local development

**Requires:** Node 26 (`.nvmrc`) and pnpm 10+ (auto-switches to the pinned
version). Don't use npm.

```sh
pnpm install
pnpm db:migrate   # creates ./data/climbs.db — required on a fresh checkout
pnpm db:seed      # optional: ~14 months of fake climbs (--reset to replace)
pnpm dev          # http://localhost:3000
```

Data can be backed up and restored from the Settings tab: **Export CSV** writes
every session and climb; **Import CSV** replaces all data with such a file. Only the
current export format imports: an export from before climb outcomes needs an
`outcome` column added to its header and rows (e.g. `send` for every row).

Other scripts: `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm db:generate`
(new migration from `src/db/schema.ts`).

## Docker

The image doesn't run migrations, so migrate first and mount the data directory:

```sh
pnpm db:migrate
make image IMAGE=climbs:dev
docker run --rm -p 3000:3000 -v "$PWD/data:/data" climbs:dev
```

## Configuration

`DATABASE_URL` — path to the SQLite file. Defaults to `./data/climbs.db`
locally and `/data/climbs.db` in the container. No other config needed.

`ALLOWED_DEV_ORIGINS` — dev only: comma-separated hosts other than localhost
that `pnpm dev` may serve to, e.g. when opening it from another device over
`tailscale serve`. Without it, the page loads from such a host but its buttons
do nothing. Set it in `.env.local` (gitignored):

```sh
ALLOWED_DEV_ORIGINS=my-machine.tailnet.ts.net
```
