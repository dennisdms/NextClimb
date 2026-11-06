# Auto-ending idle sessions

Amends [ADR-0005](0005-sessions.md). A session left running by mistake ends
itself once idle for a configurable time: 1 hour by default; 30 min, 1–4 hours
or never in Settings.

- **Idle means no writes.** Starting the session or logging, deleting or
  restoring a climb sets `sessions.last_active_at`. Browsing doesn't count.
  Sessions without it (older rows, imports) fall back to their start and climb
  times. A backdated climb counts from when it was logged.
- **Checked lazily on the server**, when the Log page loads or a climb is
  logged, so no background job is needed. It ends like pressing End: at the
  last climb, or discarded if empty. An open page refreshes at the deadline.
- **Preferences are key/value rows** in a `preferences` table; a missing key
  takes its default. Not exported to CSV.
