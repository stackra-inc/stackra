---
"@stackra/gen": minor
"@stackra/cli": minor
"@stackra/runway": minor
"@stackra/repo-checks": minor
"@stackra/typescript-config": patch
---

A service no longer holds the service runtime's files (ADR 0091, amendment of 2026-12-09, STA-3916). Gen writes the engine tree (`encore.app`, `stackra-encore/<service>/`, the wiring suite and its config) only when the runtime needs it, into an engine root outside the source tree: `engineRootOf` of `@stackra/runway/node`, `<cache>/apps/<workspace hash>/<member path>` in the per-user engine cache. `generate(root, { engine })` writes it there through `writeEngineTree`, which links the member's other entries beside it; `stackra dev` of a service and `stackra test --tier wiring` write it and start the runtime there, and `stackra gen --engine` writes it before a runway image or compose build, whose deploy tree reads it from there. Plain `stackra gen` and `stackra gen --check` never write or compare it, so a Workers-only service never gets one, and nothing Encore-specific is committed: the runtime's copy of the compiled migrations is derived from the committed `.stackra/migrations`.

What an older version left in a service is deleted by `stackra gen` and refused by `stackra gen --check` (`engine_output_in_member`); `stackra validate --repository` reports it too (`engine-output-committed`), and `gitignore-stackra` no longer asks for `services/<name>/encore.app`. A member of an existing Encore app keeps its committed output. To upgrade, run `stackra gen`, commit the deletion, drop the `encore.app` and `stackra-encore` lines from `.gitignore`, and run `stackra gen --engine` before an image step (see the 0.37 upgrade note).
