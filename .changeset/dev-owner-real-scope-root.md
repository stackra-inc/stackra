---
"@stackra/scope": minor
"@stackra/iam": patch
"@stackra/gen": patch
---

A fresh app's dev token reaches its actions again instead of `403 scope_unresolved` (STA-2829). Under `stackra dev`
the boot gave the seeded dev user owner at the scope root, but a fresh dev database has no root node, so the grant
named a new id the tree never held; `resolveRequestScope` settles each grant by its node's id and dropped it, leaving
the caller no grant at all.

- `@stackra/scope/node` adds `ensureScopeRoot(container)`: the node at `ScopeConfig.root`, added at the first declared
  level when the tree has none, inside one scope session over the root's path (the table's row security). A root the
  tree already holds is answered as stored, so a restart or a provisioned root changes nothing.
- `seedDevOwner(container, user, root?)` of `@stackra/iam` takes that node. Its own earlier snapshot that names the
  root's path by another id is replaced by the next version, so a dev database seeded by an older boot recovers on
  restart; a snapshot an IAM event wrote is never touched.
- The boot `stackra gen` writes for a service with `@stackra/iam`, `@stackra/app` and `@stackra/scope` passes
  `await ensureScopeRoot(container)` to `seedDevOwner`, still only for the dev user `devSignInUser` answers.
