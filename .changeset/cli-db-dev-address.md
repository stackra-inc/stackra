---
"@stackra/cli": minor
---

`stackra db migrate`, `db rollback` and `db seed` (and `stackra seed-pack`) find the dev database by themselves on
`dev` (STA-3299). A set `DATABASE_DIRECT_URL` or `DATABASE_URL` still wins; without one they use the `postgres` entry
of the dev facts file `stackra dev` wrote, else the running engine's address of the member's database (asked only when
Stackra's delivered engine holds the daemon, so no daemon is started or restarted). Each run prints exactly one line
naming the source, with the password replaced by `***`; with no dev session running the command fails with one line
saying to start `stackra dev` or set `DATABASE_URL`, before any database is touched. Other environments are unchanged.
