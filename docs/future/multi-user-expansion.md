# Multi-user expansion: auth, feed, media (hypothetical)

**Status: hypothetical — not decided, not scheduled.** Written to capture
research and reasoning from a conversation exploring "what if," so it doesn't
need re-deriving later. Nothing here is implemented.

## Conflicts with current product scope

`PRODUCT.md` currently states:

> **Frozen scope (confirmed):** Log + the three chart views is the complete
> product. Future work should deepen craft within this shape, not add
> surfaces.

> Single-user by design (ADR-0002): no accounts, no sharing, no multi-tenant
> concerns.

This doc's premise — auth, multiple users, friends, an activity feed, media —
directly reverses that. If this direction is ever pursued for real,
`PRODUCT.md`'s frozen-scope section needs an explicit update (and probably a
real ADR for the multi-user pivot itself), not a quiet contradiction between
two docs.

## Why not a separate backend (e.g. Java)

Considered and rejected for now. Auth, a multi-user Postgres store, and a
friends feed are all well-supported inside the existing Next.js monolith —
none of them specifically require a second service or language. `src/domain`
and `src/repo` are already framework-agnostic, which is what makes adding
these without a rewrite possible.

A real split into a separate backend service would only be justified by:

- A second independent client (e.g. native iOS/Android) needing a stable API
  contract outside Next's Server Action RPC model, or
- Backend compute genuinely better suited to a different runtime, or
- Independent scaling/deploy needs.

Even "add an iOS app" doesn't require a different backend language on its
own — it requires a real JSON API, which Next.js Route Handlers
(`app/api/.../route.ts`) provide, sitting next to the existing Server
Components/Actions and reusing the same repo/domain layers. Token-based auth
(vs. session cookies) is the one piece of genuinely new work a native client
needs, regardless of what's behind the API.

## Proposed stack

- **Framework:** stays Next.js (App Router). Add `app/api/*` Route Handlers
  only if/when a non-web client (iOS) is actually built.
- **Datastore:** Postgres, via Drizzle — already ADR-0002's stated exit path
  from SQLite ("if multi-user or HA is ever wanted, this is the decision to
  revisit"). Swap the dialect in `src/db/connect.ts`; keep `src/repo` as the
  seam between app code and storage.
- **Auth:** Better Auth. Fastest-growing TypeScript-first auth library as of
  2026, has a Drizzle adapter, no vendor lock-in — fits self-hosting.
  Auth.js/NextAuth is the safe fallback if Better Auth's plugin model doesn't
  fit. Do not use Lucia — deprecated by its maintainer in March 2025, now
  positioned as a reference implementation, not a library to install.
- **Media (photos, video):** S3-compatible object storage, never Postgres
  blobs. Two realistic options:
  - **MinIO**, self-hosted alongside Postgres in the same infra — fits the
    existing Docker/PVC homelab pattern already used for deployment.
  - **Cloudflare R2** — managed, S3-compatible, zero egress fees, less ops.
  Upload via **presigned URLs**: client requests a signed PUT URL from a
  Route Handler, uploads the file directly to storage, then a `media` row
  records `{ owner, object_key, mime_type, timestamp }`. Keeps large files
  off the Next.js server entirely.
- **Notes:** plain text columns/table in Postgres — no object storage needed.
- **Activity feed:** fan-out-on-read (pull), not fan-out-on-write. At
  friends-app scale this is just `WHERE user_id IN (my friends)` against an
  ascents-shaped table — no new feed table, no fan-out job. Only worth
  reconsidering if a single user's follower count gets very large (industry
  rule of thumb is roughly 100K before push-based fan-out earns its
  complexity) — i.e. essentially never for this app.

## Security patterns to build in from the start, not retrofit

These came up specifically because Server Components/Server Actions have
known footguns that the current single-user, no-auth app doesn't have to
worry about yet:

- **Server Actions are public POST endpoints, not protected by the UI that
  calls them.** Every mutating action (e.g. a future `deleteAscent`) must
  check resource ownership itself (`WHERE id = ? AND user_id =
  currentUser.id`) — a delete button only being rendered next to the owner's
  own rows is a UI fact, not server-side enforcement. Skipping this is a
  direct IDOR.
- **Don't over-serialize.** Fetching a full DB row (e.g. a friend's `users`
  row) and passing it into a Client Component ships every field to the
  browser, not just what's rendered. Use narrow, explicit public shapes —
  mirrors the existing `Ascent` vs `AscentRow` split in this codebase.
- **Scope caching/revalidation per user.** The current
  `revalidatePath`-over-fixed-global-paths pattern in `src/app/actions.ts`
  breaks once data is per-user; cache keys need to include user identity or
  one user's cached response can leak to another.
- **Don't rely solely on middleware for auth.** A real Next.js CVE (early
  2025, via a spoofable internal header) let requests bypass middleware
  entirely. Enforce authorization at the data-access layer too, independent
  of whatever middleware does.

## Sources

- [Better Auth vs Lucia vs NextAuth (2026)](https://trybuildpilot.com/625-better-auth-vs-lucia-vs-nextauth-2026)
- [Lucia Auth v3 vs Better Auth vs Stack Auth: Self-Hosted Auth 2026](https://www.pkgpulse.com/blog/lucia-auth-v3-vs-better-auth-vs-stack-auth-self-hosted-2026)
- [System Design: Fan-out on Write vs. Fan-out on Read — Trade-offs](https://rurutia1027.medium.com/system-design-social-platforms-fan-out-on-write-vs-fan-out-on-read-trade-offs-3a9a6eb339f0)
- [How Do You Architect a Scalable Activity Feed System?](https://getstream.io/blog/scalable-activity-feed-architecture/)
- [How to Self-Host an S3-Compatible Object Store with MinIO](https://www.freecodecamp.org/news/how-to-self-host-an-s3-compatible-object-store-with-minio-on-your-staging-server/)
- [Building a File Storage With Next.js, PostgreSQL, and Minio S3](https://www.alexefimenko.com/posts/file-storage-nextjs-postgres-s3)
- [Best Tech Stack for a Social Media Tool as a Solo Developer](https://solodevstack.com/blog/best-tech-stack-social-media-tool-solo-developer)
- [The Best SaaS Stack in 2026](https://makerkit.dev/blog/saas/saas-stack-2026)
