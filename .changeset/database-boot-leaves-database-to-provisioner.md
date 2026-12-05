---
"@stackra/database": patch
---

`PostgresDatabaseDriver` no longer checks for or creates the database at boot (`ensureDatabase: false`): the server's
provisioner owns it (the engine's dev drivers, Runway's stacks). The engine's external dev Postgres gives the database
another physical name behind its proxy, so the check tried to create it there, the proxy refused ("unknown database")
and the app exited at boot (STA-3294).
