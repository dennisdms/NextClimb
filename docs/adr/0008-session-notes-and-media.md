# Session notes and media

Amends [ADR-0002](0002-sqlite-on-pvc.md) and [ADR-0005](0005-sessions.md). A
session can carry **notes** and **media** (photos and videos). Notes belong to
the session. Media also belongs to the session, optionally linked to one of its
climbs, so a photo of the wall or beta needs no climb, and a send video shows on
the climb it records.

- **Notes are one text field on the session.** They can reference a photo or
  video with a token that renders as a tappable link; a token whose media is
  gone renders as missing rather than breaking the note.
- **Media files live on disk, metadata in SQLite.** Files sit in a flat
  `media/` directory next to `climbs.db`, named by a random key, with a
  thumbnail beside each. A `media` table holds the session, the optional climb,
  kind, type, size, dimensions, duration, and when it was taken. Files are
  never modified after writing, so they cache forever and back up
  incrementally. Storing blobs in SQLite was rejected: partial reads, which
  Safari needs to play video, would mean chunking blobs by hand, and the
  database would grow by gigabytes that every backup copies and only `VACUUM`
  reclaims. S3 was rejected for now: its main gain is off-site durability, at
  the cost of credentials, CORS, and a dev stand-in. Storage sits behind a
  small module so it can be swapped later.
- **The browser compresses; the server only stores.** Photos are resized to
  about 2048 px and re-encoded as JPEG, which also strips location metadata;
  the capture time is read first. Videos are re-encoded with WebCodecs to 720p,
  30 fps, H.264 at about 2 Mbps (about 15 MB a minute), up to 3 minutes.
  Thumbnails are made in the browser too. The server needs no ffmpeg or image
  library; it streams uploads to a temp file and renames them into place, then
  writes the row. Media is served with byte-range support and immutable cache
  headers.
- **Media can be added during a session or attached later**, including to
  ended sessions, and relinked to a different climb. Adding media or notes
  to an active session counts as activity for auto-ending
  ([ADR-0007](0007-auto-end-idle-sessions.md)).
- **Deleting.** Deleting a session deletes its media. Deleting a climb with
  linked media asks whether to delete the media too or keep it on the session.
  The row is removed before the file; a sweep at startup deletes files with no
  row, so a crash leaves at most stray files, never broken rows.
- **The volume grows** from 2 Gi to 10 Gi. `local-path` can't expand in place,
  so this is a new PVC with `climbs.db` copied across.
- **Export** asks whether to include media. Without it, you get the CSV, which
  gains a `session_notes` column repeated on each of a session's rows. Import
  still accepts the header without it, an exception to ADR-0006's
  current-format-only rule, since existing backups would otherwise need editing.
  With media, a zip holds the CSV, a media manifest, and the files. Import takes
  either and, as before, replaces everything, media included.

Consequence: a backup is no longer `cp climbs.db`. It's the whole data
directory, or an export with media.
