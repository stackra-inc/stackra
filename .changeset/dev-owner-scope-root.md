---
"@stackra/scope": patch
"@stackra/iam": patch
"@stackra/gen": patch
---

Under `stackra dev`, the dev token reaches a fresh app's actions again instead of `403 scope_unresolved` (STA-3274
follow-up, found by the create smoke test, STA-2829). A served call settles its caller's grants on the scope tree by
node id, and a fresh dev database held no root node, so the dev owner's grant was dropped. `seedScopeRoot` (new,
`@stackra/scope/node`) adds the root node at `ScopeConfig.root` when the tree has none, in a session over the root's
path, and answers its id; the generated boot of a service with `@stackra/iam`, `@stackra/app` and `@stackra/scope`
calls it, only for the dev user `devSignInUser` answers, and passes the root to `seedDevOwner`, which takes it as a new
optional third argument. A dev database seeded before this keeps no stale grant: `seedDevOwner` rewrites its own
owner grant at the next version when it names another id for the root's path. Run `stackra gen` to rewrite the boot.
