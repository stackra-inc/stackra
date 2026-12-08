/**
 * Stackra file contract:
 * Purpose: `OrmCompileDeps`, the two side effects of `compileWorkerOrmFunctions` (STA-3765): bundling the member's
 *          registrations with its compiler, and importing that bundle to reach `compileOrmFunctions`.
 * Boundary: a type only; `ORM_COMPILE_DEPS` is the real pair, and the tests pass fakes, so they run without esbuild or
 *           MikroORM.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2 and 3).
 */

/** What `compileOrmFunctions` of `@stackra/database/node` answers. */
interface CompiledOrmModule {
  readonly source: string;
  readonly count: number;
  readonly version: string;
}

/** The two side effects of the step, injectable so its tests run without esbuild or MikroORM. */
export interface OrmCompileDeps {
  /** Bundles `contents` (resolved from `folder`) to `outfile`, every package import external. */
  readonly bundle: (folder: string, contents: string, outfile: string) => Promise<void>;
  /** Runs the bundle's `compileOrmFunctions` (in a fresh process) and answers it, or no compiler when it has none. */
  readonly load: (
    file: string,
  ) => Promise<{ readonly compileOrmFunctions?: () => CompiledOrmModule }>;
}
