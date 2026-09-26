# Rockclimbing Tracker

A personal, mobile-first PWA for logging indoor climbs and watching progress over
time. Records successes only — see [CONTEXT.md](CONTEXT.md) for the domain model
and [docs/adr/](docs/adr/) for the decisions behind it.

## Prerequisites

- **Node 26** — the major version in [`.nvmrc`](.nvmrc); `nvm use` picks it up.
- **pnpm 11.20.0** — pinned by `packageManager` in `package.json` and enforced by
  pnpm's own `managePackageManagerVersions`, so any recent pnpm self-switches to
  that version. Corepack is *not* the mechanism: it was unbundled from Node and is
  absent from Node 26. Install pnpm directly — `brew install pnpm`, or
  `curl -fsSL https://get.pnpm.io/install.sh | sh -`. Do not use npm to run
  project scripts.
- **Tailscale** — `origin` is a Gitea host on the tailnet
  (`gitea.tailde7673.ts.net`), so cloning and pushing require the machine to be
  on the tailnet. Nothing else about development needs the network.

A pnpm older than 10 will appear to work but silently ignores the `allowBuilds`
settings in `pnpm-workspace.yaml`, which blocks `better-sqlite3`'s native build
and fails at runtime rather than at install. Install a current pnpm and let the
`packageManager` pin do the rest.

## Setup

```sh
git clone https://gitea.tailde7673.ts.net/dschimtzek/NextClimb.git
cd NextClimb
pnpm install
pnpm db:migrate   # required: creates ./data/climbs.db and applies the schema
pnpm dev          # http://localhost:3000
```

`pnpm db:migrate` is not optional on a fresh clone. The SQLite file lives in
`data/`, which is gitignored (ADR-0002), so a new checkout has no database at all
until migrations run — without it the app starts and then errors on first query.

A fresh clone starts with an **empty** log. Your real climbing data lives on the
cluster's PersistentVolume, not in git; `/api/export` produces CSV but there is
no import counterpart, so moving real data between machines means copying the
SQLite file out of the PVC by hand.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Next dev server on :3000 |
| `pnpm build` | Production build (Turbopack, standalone output) |
| `pnpm start` | Serve a production build |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest, single run |
| `pnpm test:watch` | Vitest in watch mode |
| `pnpm db:generate` | Generate a new Drizzle migration from `src/db/schema.ts` |
| `pnpm db:migrate` | Apply pending migrations |

## Configuration

`DATABASE_URL` is the only environment variable the app reads. It defaults to
`./data/climbs.db`, so local development needs no `.env` file. The container sets
it to `/data/climbs.db`; the test suite and the Docker build use `:memory:`.

## Container image

`IMAGE` is required and has no default:

```sh
make image IMAGE=gitea.tailde7673.ts.net/dschimtzek/rockclimbing-tracker:dev
make push  IMAGE=gitea.tailde7673.ts.net/dschimtzek/rockclimbing-tracker:dev
```

`make image` builds single-arch for the host. `make push` builds each arch and
stitches one multi-arch manifest. On Apple Silicon, cross-arch builds need
Rosetta in the VM — `colima stop && colima start --vz-rosetta` — otherwise QEMU
core-dumps `pnpm install`. See the comments in the [Makefile](Makefile).

## Deployment

Pushing to `main` triggers `.gitea/workflows/build.yml`, which builds and pushes
the image, then commits the new tag into
`clusters/homelab/apps/rockclimbing-tracker/deployment.yaml`. Flux reconciles the
cluster from `clusters/homelab/`. Deploy commits are made by the runner, so
expect a `deploy: rockclimbing-tracker@<sha>` commit to land on `main` after
each push.

## Repository docs

- [CONTEXT.md](CONTEXT.md) — domain language and the Ascent model
- [PRODUCT.md](PRODUCT.md) — product surface and platform
- [DESIGN.md](DESIGN.md) — design system tokens and rules
- [docs/adr/](docs/adr/) — architecture decisions
- [docs/future/](docs/future/) — deferred ideas, not current scope
