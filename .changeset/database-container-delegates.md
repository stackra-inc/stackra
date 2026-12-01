---
"@stackra/database": patch
---

The `PostgresDatabaseDriver` the container builds for the `Database` port from the generated wiring (with no MikroORM)
now stands for the database the boot connected (`Database.current()`): its calls, detached runs and `close` go to that
one, and a call before the boot connected throws a message that names the boot. Before, it was a second, unconnected
driver, so anything that took `Database` from the container (tenancy's `CallIsolationDriver`, the health indicators,
the Postgres stores) failed with `Cannot read properties of undefined (reading 'em')`. `orm` is now a read-only
accessor.
