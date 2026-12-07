---
"@stackra/cli": patch
"@stackra/gen": patch
---

A service made by `stackra new service` now passes its first `stackra gen` (R1 and R2 of the 0.34.0 CLI test matrix,
STA-3471, STA-3472). The service declares every package the files gen writes for it import (`@stackra/actions`,
`cache`, `config`, `console`, `database`, `events`, `queue` and `storage`, beside `app`, `container` and
`contracts`), with its dependencies in key order, and maps `#schemas/*` to `src/schemas/`, so a service-level options
schema resolves. Written into an existing workspace, the service also adds the `catalog:` entries it names that the
workspace's catalogs lack to `pnpm-workspace.yaml` (the three PGlite test peers of `--data`, at the versions the CLI
ships), keeping the file's comments and entries, and lists them under "Changed:"; `pnpm install` then resolves them
instead of failing with `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC`. The `module`, `model` and `migration` scaffolds
do the same for the packages they declare, and a tenant-owned model in a service that runs `@stackra/tenancy` brings
the `test:int` script and the Postgres container peers the generated isolation test runs on. When gen refuses
undeclared packages, it now also names the console a package's commands need and the packages of the server
contributions it binds for a declared package (the query cache evictor of `@stackra/actions` that comes with
`@stackra/cache`) in the same run, instead of one more layer per run.
