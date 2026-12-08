/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerOrmFunctionFiles` (STA-3765): the stand-in module exports `undefined`, so a boot
 *          built without the CLI's Workers export passes no `compiledFunctions`, and its declaration types the default
 *          export as `HyperdriveDatabaseOptions["compiledFunctions"]` of `@stackra/database/worker`; both carry the
 *          generated header.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 and 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { emitWorkerOrmFunctionFiles } from "#core/functions/emit-worker-orm-function-files.function";

describe(emitWorkerOrmFunctionFiles, () => {
  const [module, types] = emitWorkerOrmFunctionFiles(WORKER_NOTES_IR);

  it("writes a stand-in module that exports undefined until the Workers export compiles it", () => {
    expect(module?.path).toBe(WORKER_FILES.ormFunctions);
    expect(module?.content).toMatch(/\nexport default undefined;\n$/);
    expect(module?.content).toContain("Runtime: worker");
  });

  it("types the default export as the Hyperdrive driver's compiledFunctions option", () => {
    expect(types?.path).toBe(WORKER_FILES.ormFunctionTypes);
    expect(types?.content).toContain(
      'import type { HyperdriveDatabaseOptions } from "@stackra/database/worker";',
    );
    expect(types?.content).toContain(
      'declare const compiledFunctions: HyperdriveDatabaseOptions["compiledFunctions"];',
    );
    expect(types?.content).toContain("export default compiledFunctions;");
  });
});
