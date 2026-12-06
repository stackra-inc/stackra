---
"@stackra/database": minor
---

The Hyperdrive database runs MikroORM without generating code at runtime, which Cloudflare Workers forbid (ADR 0542).

- `compileOrmFunctions(entities)` (`@stackra/database/node`, new) generates MikroORM's per-entity functions (hydrators,
  comparators, snapshot generators, result mappers and primary-key getters) ahead of time, in Node, as the source of an
  ES module, the same set MikroORM's own `mikro-orm compile` command makes.
- `HyperdriveDatabaseDriver.connect` takes that module's default export as `compiledFunctions` (MikroORM's option of
  the same name), so a Worker looks each function up instead of calling `new Function`. Both build their MikroORM
  configuration from one shared shape, so the keys and bodies agree. A function still generated at boot fails it with
  an error that names the fix, its `EvalError` as the cause.
