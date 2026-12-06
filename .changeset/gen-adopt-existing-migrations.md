---
"@stackra/gen": minor
"@stackra/cli": minor
---

A 0.33 app can now take its applied migrations into the migration lock on its first 0.34 run (STA-2877).
0.33 wrote no lock, so gen refused an applied migration that holds a statement 0.34 classes `banned` (a backfill, an
index built without `CONCURRENTLY`, a lock or a table rewrite) or that fails an authoring rule 0.34 added, and it
wrote no lock while it refused. Run `stackra gen --adopt-existing-migrations` once, in the service or at the
workspace root, while a service's `stackra.manifest.json` has no `migrations` section. Gen takes the service's own
migrations on disk as already applied: they compile frozen, their statements are released, and the lock it writes
names every one of them. An entry that holds a banned statement, or that meets a newer authoring rule only frozen,
carries `"grandfathered": true` in the lock, and the run warns about it (`migration_banned_adopted`,
`migration_rule_frozen`). Review those warnings and commit `stackra.manifest.json` only when a database already
applied those migrations. A migration a 0.33 database applied shipped in a commit, so in a git checkout an own
migration git holds as uncommitted (untracked, or edited since `HEAD`) refuses the adoption
(`migration_adopt_uncommitted`): adopt the committed history first, then add the new migration, which meets every 0.34
check. Gen cannot see a database, so a committed migration no environment applied is still adopted; the
`migration_banned_adopted` warning says so.

The step is taken once. When a service already has a lock, the option changes nothing for it, so a migration added
after the lock meets every check, and a grandfathered migration that is edited later is refused by its SHA-256
(`migration_locked_changed`) like any locked one. A declared package's migrations are never adopted. In a workspace
run, the `migration_banned_adopted` warning stays in the report when a later round reruns the service. Without the
option, a `migration_banned` refusal of a committed own migration in a service with no lock, and a
`migration_compile_failed` that a frozen compile would pass, now name `stackra gen --adopt-existing-migrations` in
their fix. The option writes the first lock, so it is refused beside `--check` or `--manifests`. `LockedMigration`
gains the optional `grandfathered` mark, and `migrationLockOf` accepts it only as `true`.
