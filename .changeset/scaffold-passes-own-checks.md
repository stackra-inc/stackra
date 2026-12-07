---
"@stackra/cli": patch
"@stackra/repo-checks": patch
---

The code `stackra new` scaffolds now passes the created app's own `stackra check` (R3 and R7 of the 0.34.0 CLI test
matrix, STA-3462).

- `new package` states the app's licence (the root `package.json` `license` that `stackra create --license` wrote) and
  copies the root LICENSE only when the app has one; a package with `--entries` or `--data` does the same, where it
  used to fail on a missing LICENSE. The `member-files` structure rule no longer asks for a LICENSE from an UNLICENSED
  member of a product repository whose root has none.
- The field docs of scaffolded models, views, inputs and column comments name their owner ("The title of the
  order."), the get query's output and the `--data` example module carry purpose sentences, so `doc-standard` passes.
- `new migration` adds its fields to the model's view as well as the model, so the actions and queries scaffolded
  after it type-check (TS2353 on `dueAt` before).
- The module test `new service` writes asserts that the module booted, which holds with feature modules too; it
  failed for a `--data` service and after `new module`.
- `new migration --table` refuses a table that no migration of the module creates, with the step to create it,
  instead of writing an ALTER that failed every later migration replay.
