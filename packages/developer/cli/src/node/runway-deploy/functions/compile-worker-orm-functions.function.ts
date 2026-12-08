/**
 * Stackra file contract:
 * Purpose: `compileWorkerOrmFunctions(folder, io)`, the step of the CLI's Workers export that makes MikroORM's entity
 *          functions for a service on the Hyperdrive database (STA-3765). MikroORM builds each entity's hydrators,
 *          comparators and key getters with `new Function`, which Workers forbid ("Code generation from strings
 *          disallowed"), so the Workers boot hands `HyperdriveDatabaseDriver.connect` the functions
 *          `compileOrmFunctions` (`@stackra/database/node`) made ahead of time. This step bundles the member's own
 *          `#stackra/registrations` (which registers its entities in the Worker's order) with the esbuild that wrangler
 *          bundles the Worker with, runs that bundle in a fresh Node process, runs the member's `compileOrmFunctions` over the
 *          registered entities, and writes the module over gen's stand-in (`WORKER_FILES.ormFunctions`).
 * Boundary: runs only where gen wrote the stand-in's types (`WORKER_FILES.ormFunctionTypes`: a Workers boot that
 *           connects Hyperdrive); otherwise it does nothing. Every package import stays external, so Node loads the
 *           member's installed `@stackra/*` once and the entities register in the same `@stackra/database` the compile
 *           reads; only the member's own files (`#` imports and relative paths) are bundled, decorators lowered by
 *           esbuild as in the Worker's bundle. The bundle is written under `.stackra/worker/` (so Node resolves the
 *           member's `node_modules` from it) and removed afterwards, even when the compile fails. Connects nothing and
 *           reads no secret: `compileOrmFunctions` builds MikroORM with a host-less URL. A member without wrangler (so
 *           no esbuild) is refused with the fix.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 2 and 3); ADR 0097 (decision 5.4: no runtime scan).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { WORKER_FILES } from "@stackra/gen";

import { ORM_COMPILE_DEPS } from "#node/runway-deploy/constants/orm-compile-deps.constant";
import type { OrmCompileDeps } from "#node/runway-deploy/types/orm-compile-deps.type";
import type { CliIo } from "#node/types/cli-io.type";

/** The module the step bundles: the member's registrations, in the Worker entry's order, then the compiler. */
const ENTRY = [
  'import "#stackra/registrations";',
  'export { compileOrmFunctions } from "@stackra/database/node";',
  "",
].join("\n");

/** Where the throwaway bundle goes: under the member, so its imports resolve from the member's `node_modules`. */
const BUNDLE = ".stackra/worker/orm-compile.mjs";

/**
 * Compiles the entity functions of the Workers service at `folder`, when its boot connects Hyperdrive.
 *
 * @param folder - the member root, right after `stackra gen`.
 * @param io - where the one summary line goes.
 * @param deps - the bundle and load; the real ones by default.
 * @returns how many functions were written, or `undefined` when the service needs none.
 * @throws Error when the member has no wrangler, its `@stackra/database/node` has no `compileOrmFunctions`, or the
 *         bundle or the compile fails (the cause attached).
 * @example
 * await compileWorkerOrmFunctions("/repo/services/example", io); // 64
 */
export async function compileWorkerOrmFunctions(
  folder: string,
  io: CliIo,
  deps: OrmCompileDeps = ORM_COMPILE_DEPS,
): Promise<number | undefined> {
  if (!existsSync(join(folder, WORKER_FILES.ormFunctionTypes))) return undefined;
  const outfile = join(folder, BUNDLE);
  try {
    await deps.bundle(folder, ENTRY, outfile);
    const loaded = await deps.load(outfile);
    if (typeof loaded.compileOrmFunctions !== "function")
      throw new Error(
        "@stackra/database/node exports no compileOrmFunctions: update @stackra/database",
      );
    const compiled = loaded.compileOrmFunctions();
    writeFileSync(join(folder, WORKER_FILES.ormFunctions), compiled.source);
    io.out(
      `  ✓ compiled ${compiled.count} MikroORM ${compiled.version} entity functions for the Workers boot\n`,
    );
    return compiled.count;
  } catch (error) {
    throw new Error(
      `could not compile MikroORM's entity functions for the Worker of ${folder}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  } finally {
    rmSync(outfile, { force: true });
  }
}
