---
"@stackra/cli": patch
---

`stackra create --target workers` now gives each service what `stackra dev` starts on a Workers dev runtime, so a fresh
app runs on the first try (STA-3707). Before, the run stopped with "cannot start the local Workers runtime: ENOENT", and
under `catalogMode: strict` the app could not add the missing packages without catalog entries.

- Each service's `package.json` gets `wrangler` (`catalog:deploy`, for `wrangler dev`) and `@electric-sql/pglite-socket`
  with its `@electric-sql/pglite` peer (`catalog:`, for `pglite-server` when no `DATABASE_URL` is set) as
  devDependencies. A dependency the service already declares is kept as it is.
- The root `pnpm-workspace.yaml` gets the catalog entries the starter lacks: wrangler 4.148.0 (the core `deploy` pin)
  and pglite-socket 0.2.18, the release whose exact peer is the starter's PGlite 0.5.15. Its `allowBuilds` lets
  `workerd` run the postinstall that fetches the runtime binary, unless the app already lists `workerd`.
- A test holds these versions to the core catalogs, so a wrangler or PGlite bump fails until a Workers app gets the
  matching pins.
