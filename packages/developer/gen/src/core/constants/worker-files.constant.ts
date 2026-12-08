/**
 * Stackra file contract:
 * Purpose: `WORKER_FILES`, where gen writes a Workers service's files: the entry module, the route table, the facts
 *          file Runway reads, the Workers variants of the wiring (worker-loadable candidates only) and of the boot, and,
 *          for a service on the Hyperdrive database, MikroORM's pre-compiled entity functions with their types.
 * Boundary: data only. All of them sit under the gitignored `.stackra/` (ADR 0091 as amended by ADR 0542), beside the
 *           engine output, so a service carries both targets and Runway picks one per environment. The wiring and boot
 *           sit in `.stackra/gen/`, so the entry imports them as `#stackra/wiring.worker` and `#stackra/boot.worker`.
 *           Gen writes the entity functions as a stand-in (`export default undefined`); the CLI's Workers export
 *           (`genWorkerExporter`) overwrites it with `compileOrmFunctions`' module right after gen (STA-3765), since the
 *           functions are made by running MikroORM in Node over the member's entities, which a pure gen cannot.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1 and 5); ADR 0091.
 */

/** The Workers output paths, relative to the member root. */
export const WORKER_FILES = {
  /** The Worker module wrangler bundles (`main`). */
  entry: ".stackra/entry/worker.ts",
  /** The route table the entry's router matches. */
  routes: ".stackra/worker/routes.ts",
  /** The build facts Runway renders the wrangler bindings from. */
  facts: ".stackra/worker/stackra-worker.json",
  /** The container wiring with only the Worker-loadable driver candidates. */
  wiring: ".stackra/gen/wiring.worker.ts",
  /** The once-per-isolate boot (`boot(container)`). */
  boot: ".stackra/gen/boot.worker.ts",
  /** MikroORM's pre-compiled entity functions the boot hands `HyperdriveDatabaseDriver.connect` (Workers forbid eval). */
  ormFunctions: ".stackra/gen/orm-functions.worker.mjs",
  /** The type of that module's default export, so the boot type-checks before the CLI compiles it. */
  ormFunctionTypes: ".stackra/gen/orm-functions.worker.d.mts",
} as const;
