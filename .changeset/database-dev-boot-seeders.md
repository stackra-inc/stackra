---
"@stackra/database": minor
---

`runDevSeeders` (from `@stackra/database/node`) runs a service's `minimal` seeders at boot in `dev` (when the environment reader answers `dev`),
through the same `runSeeders` and seed ledger as `stackra db seed`: one line per seeder (`ran`, or `skipped ...
(unchanged)`), `boot` recorded as who ran it, nothing written on a second boot, and an error that names the failing
seeder. Any environment other than `dev` is refused before the ledger is read. `runSeeders` takes an optional
`onSeeder(key, outcome)` callback, called as each seeder runs or is skipped (V7, loop 1 of 4 Dec).
