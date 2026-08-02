# SQLite on a PersistentVolume, single replica

Data is stored in a single **SQLite** file on a **ReadWriteOnce PersistentVolume**,
and the app runs as a **single-replica** Deployment. We explicitly chose *not* to
run Postgres or any database server.

Why: the dataset is one user's append-only list of three-field records — tiny and
low-concurrency. SQLite needs no server to run, patch, or back up (a backup is
`cp climbs.db`), which suits a set-and-forget homelab service. Postgres would add
ongoing ops for data that will never need it.

Consequences:

- **Cannot horizontally scale.** A single SQLite file on a RWO volume means one
  replica only. This is irrelevant for a single user but forecloses HA without a
  storage change.
- If multi-user or HA is ever wanted, this is the decision to revisit — swapping
  the store (via the query layer) to Postgres.
