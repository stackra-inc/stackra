/**
 * Stackra file contract:
 * Purpose: the type of `stackra-e2e-orm-functions`, the module the Workers end-to-end test writes before it bundles
 *          the fixture (`compileOrmFunctions(E2E_ENTITIES).source`, under `dist/worker-e2e/`) and maps the specifier
 *          to with wrangler's `alias`: its default export is MikroORM's pre-compiled entity functions, which the
 *          fixture hands `HyperdriveDatabaseDriver.connect` as `compiledFunctions`.
 * Boundary: an ambient declaration for typecheck only; the module itself exists only inside the test's build.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 11).
 */
declare module "stackra-e2e-orm-functions" {
  import type { HyperdriveDatabaseOptions } from "@stackra/database/worker";

  /** MikroORM's pre-compiled entity functions for the fixture's entities. */
  const compiledFunctions: NonNullable<HyperdriveDatabaseOptions["compiledFunctions"]>;
  export default compiledFunctions;
}
