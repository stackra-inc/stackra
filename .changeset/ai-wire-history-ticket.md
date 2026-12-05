---
"@stackra/ai": minor
---

The assistant wire contract after the second review (ADR 0538 amendment of 2026-12-05). A `hello` for a known thread
asks for its turns (`history: true`), and the server's `history { threadId, upTo, turns }` lets the client rebuild the
real conversation before the replay. `ready` may name an SSE `streamId`. Limits cut for display instead of refusing: a
decision preview line keeps 200 characters, an error text 500; a run state carries up to 200 decisions; a `file` may be
a `store:<key>` reference. `data:` and `javascript:` links stay refused. The sign-in ticket is specified: 60 seconds,
single use, one person and one thread.
