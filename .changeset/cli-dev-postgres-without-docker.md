---
"@stackra/cli": minor
---

`STACKRA_DEV_POSTGRES_URL=<url> stackra dev` (or `--postgres <url>`, which warns that a password in it shows in the
process list) runs a service's dev database on a Postgres server you already run, with no Docker container (STA-3294).
Every printed form of the URL hides its whole user part, even a password the URL parser misreads; the quick doctor
checks that the server answers instead of checking Docker; the session record keeps `mode: "postgres"` and the server
without user or password; and `stackra db` finds the app's database on that server from the URL in
`STACKRA_DEV_POSTGRES_URL`. The run stops before anything starts, and again just before the engine starts, when an
engine daemon runs with other database settings (it would otherwise be restarted for every app on the machine), when
its socket keeps refusing, when a member selects a driver whose dev backing is a container (naming the member), or
when the dev compose would start a container without `--no-infra` (which a root run hands its members). Without the
URL, a service's `stackra dev` refuses a daemon a `--postgres` session started instead of restarting it on Docker.
