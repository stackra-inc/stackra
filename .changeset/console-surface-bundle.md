---
"@stackra/gen": minor
"@stackra/cli": minor
---

The console of a created app is written by gen (A50, ADR 0515 decision 3). `emitSurfaceBundle` (`@stackra/gen`) builds
the bundle of a surface on a Stackra line from the services' committed manifests: `resources.ts` and the clients its
pages read (as an app's `emitResources` and `emitClients` write them, the clients beside it instead of
`#stackra/clients/*`) and `bundle-entry.ts`, whose default `register(shell)` registers the panel pages, the recorded
resource trees, the resources' routes and a navigation link for each resource with a `navigation` entry, then each
surface package's `./console` entry. `stackra gen` at a workspace root with a root runway writes it into
`.stackra/surfaces/<surface>/` (`writeSurfaceBundles`); `--check` skips it, as the folder is never committed.
