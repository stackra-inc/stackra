---
"@stackra/database": patch
---

`PostgresDatabaseDriver` no longer checks for or creates the database at boot (`ensureDatabase: false`): the server's
provisioner owns it (the engine's dev drivers, Runway's stacks). The engine's external dev Postgres gives the database
another physical name behind its proxy, so the check tried to create it there, the proxy refused ("unknown database")
and the app exited at boot (STA-3294).

The behaviour change: a `DATABASE_URL` naming a database that was never created no longer gets it created at boot (or
by `stackra db migrate`); the first query fails with Postgres's own "database does not exist" instead.
