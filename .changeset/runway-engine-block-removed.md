---
"@stackra/cli": minor
"@stackra/gen": minor
---

BREAKING: the engine block in the runway file is removed; delete `providers.encore` when upgrading.

Gen and the CLI no longer read anything from that block. A service's `encore.app` is always written with an empty id,
so the service runtime runs locally with no hosted link and keeps its own local identity in its gitignored `.encore/`
folder, which gen never touches. A root runway that still carries the block, empty or filled, is refused with one
error and one text, `runway_engine_block_removed` (`ENGINE_BLOCK_REMOVED` of `@stackra/runway`, which gen's
`RUNWAY_ENGINE_BLOCK_REMOVED` repeats word for word): by gen once for the workspace, by `stackra validate
--repository` through the runway parser, and by the `stackra dev` pre-flight (the doctor row `root runway current`).
The refusal `service_app_missing` (`encore_app_missing` before 0.34.0) is gone with the block (plan item V13).

The release providers no longer read an app id from the root runway either: the engine-cloud provider is built only
when the job's environment configures the app id (`STACKRA_RUNWAY_ENCORE_APP`); a target naming that destination
without it is refused, as any destination no provider serves.

Upgrade entry: `runway-engine-block-removed`
