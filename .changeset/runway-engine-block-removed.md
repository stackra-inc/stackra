---
"@stackra/cli": minor
"@stackra/gen": minor
---

BREAKING: the engine block in the runway file is removed; delete `providers.encore` when upgrading.

Gen and the CLI no longer read anything from that block. A service's `encore.app` is always written with an empty id,
so the service runtime runs locally with no hosted link and keeps its own local identity in its gitignored `.encore/`
folder, which gen never touches. A root runway that still carries the block, empty or filled, is refused with one
error, `runway_engine_block_removed` (`RUNWAY_ENGINE_BLOCK_REMOVED`, exported by `@stackra/gen`), by gen for every
service, by `stackra validate` (its config phase and `--repository`) and by the `stackra dev` pre-flight (the doctor
row `root runway current`). The refusal `service_app_missing` (`encore_app_missing` before 0.34.0) is gone with the
block (plan item V13).
