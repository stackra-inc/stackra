---
description: "Tasks for STA-2949: keep an app's own Encore keyspaces beside the generated cache"
---

# Tasks: Keep an app's own Encore keyspaces beside the generated cache

**Input**: Design documents from `.agents/specs/sta-2949-encore-app-keyspaces/`

- [x] T001 `EncoreAppKeyspace`, `EncoreNames.keyspaces`, `EncoreResource.cluster` in `packages/foundation/contracts/src/core/types/` — covers: FR-001
- [x] T002 [US1] app keyspace rows, refusals and per-cluster collisions in `packages/developer/gen/src/core/functions/encore-resources-of.function.ts` and the `app keyspace` rule in `encore-name-rules.constant.ts` — covers: FR-001, FR-002, EC-01, EC-02
- [x] T003 [US1] the adopt fix in `packages/developer/gen/src/core/functions/check-encore-name-lock.function.ts` — covers: FR-003, EC-03
- [x] T004 [US2] one slot per member in `packages/runtime/cache/src/node/` and `cache.encore.member` in the cache schema and options — covers: FR-004
- [x] T005 [US2] the member key in `packages/developer/gen/src/core/functions/emit-encore-cache.function.ts` and the cache goldens — covers: FR-005
- [x] T006 unit tests for T002 to T005, docs and changeset — covers: AC-002
