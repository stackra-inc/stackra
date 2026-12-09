---
"@stackra/runway": minor
---

A Compose stack can name a recipe (STA-3273). `recipe: zitadel` with a `zitadel` block (`domain`, `database`) runs
ZITADEL on a Figentra Data database of the same runway, so a root runway declares its identity server next to its
Workers members in a few lines.

- The recipe fills one digest-pinned ZITADEL service: `start-from-setup` on the database Runway created, the
  migrator's direct URL read from the vault by name (`<RESOURCE>_MIGRATOR_URL`), every session acting as the
  database's owner role, `zitadel ready` as the health check, the tunnel route over HTTP/2 at the domain, and the
  first-instance token copied into the vault as `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`.
- The stack's vault folder is the one `runway data apply` writes the login to, so the master key goes beside it.
- Every value the recipe fills can be set again in the stack, and the stack's value wins. The recipe refuses, at
  its path, a stack in more than one environment, a database that is not `figentra-data`, a database with no
  cluster for the environment, and a migrator that is disabled or smaller than ZITADEL's pool.
