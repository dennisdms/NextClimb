---
name: issue
description: Track future work as Gitea issues via the `tea` CLI — create, shape, split, list, and work on issues using the repo's label set. Use when the user wants to log an idea or bug, see what's next, refine an issue, or implement one by number.
---

# Issue

Issues live in this repo's Gitea (`tea` is logged in; run it from the repo root and it infers the repo). Keep it light: one person, one app.

## Labels

Every issue gets **one type** and **at most one state**.

| Label | Kind | Meaning |
|---|---|---|
| `feature` | type | New or improved user-visible behavior |
| `bug` | type | Something is broken |
| `idea` | state | Rough; needs shaping before it can be built |
| `ready` | state | Fully specified; can be built without asking anything |
| `blocked` | state | Waiting on another issue or decision (say which in the body) |

Open with no state label = `idea`. Done = closed. Not doing it = close with a one-line comment.

## Issue shape

- **Title:** imperative, user-facing ("Add session summary screen", "Fix grade picker resetting").
- **One issue = one slice** that can ship and be verified on its own, sized for one session. Bigger → split.
- **Body:**

  ```markdown
  ## Why
  <problem or motivation, 1–3 lines>

  ## Done when
  - [ ] <observable, testable criterion>

  ## Not doing
  - <adjacent thing that's out of scope>   (optional)

  Blocked by #N   (only if blocked)
  ```

- Describe behavior, not implementation. No file paths or line numbers — they go stale.
- `ready` requires a "Done when" list concrete enough to check off without asking the user.

## Operations

Always show the drafted title, body, and labels and get the user's OK before creating or editing an issue.

**New** — "new issue …", "log a bug …"
Draft from the description. If it already meets the `ready` bar, label it `ready`; otherwise `idea`.
```sh
tea issues create -t "<title>" -L feature,idea --description-file - <<'EOF'
<body>
EOF
```

**Shape** — "shape #N"
Read it (`tea issues N`, `tea comments N`), look at the relevant code, then ask the user a few focused questions — a round at a time — until "Done when" is concrete and "Not doing" is clear. Rewrite the body and swap `idea` → `ready`.
```sh
tea issues edit N --description-file - --add-labels ready --remove-labels idea <<'EOF'
<body>
EOF
```

**Split** — "split #N" or "split <idea>"
Break it into vertical slices (each cuts through UI → data end-to-end and is demoable alone). Present the list with what each delivers and what blocks it; iterate until approved. Create them blockers-first so `Blocked by #N` can reference real numbers; put `Part of #N` at the top of each body if splitting an existing issue. Close the parent only if the user says so.

**Next** — "what's next", "list issues"
`tea issues list -L ready` (and `tea issues list` for everything). Show `ready` first, skip anything `blocked` whose blocker is still open. Let the user pick.

**Work on #N** — "work on #N", "do #N"
Read the issue and comments. If it's not `ready`, shape it first. Implement against "Done when", respecting "Not doing". When done, check off the criteria in the body and propose a commit whose message ends with `Closes #N` — per CLAUDE.md, get sign-off before committing, then push to main (Gitea closes the issue on push).

**Close without doing** — `tea comments N "<reason>"` then `tea issues close N`.
