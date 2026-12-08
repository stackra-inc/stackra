---
"@stackra/gen": patch
"@stackra/cli": patch
---

A Workers service on the Hyperdrive database now boots with MikroORM's entity functions compiled ahead of time. MikroORM builds each entity's hydrators, comparators and key getters with `new Function`, which Workers forbid, so every request of a new `stackra create --target workers` app failed with "MikroORM generated an entity function at runtime, which Workers forbid" (STA-3765). Gen's Workers boot now imports `./orm-functions.worker.mjs` (a stand-in gen writes, with its types) and hands it to `HyperdriveDatabaseDriver.connect` as `compiledFunctions`; the CLI's Workers export (`stackra runway workers:export`, `stackra dev` on Workers and every Workers build) bundles the member's registrations with the esbuild of its wrangler, runs `compileOrmFunctions` of its `@stackra/database/node` in Node, and writes the module over the stand-in.
