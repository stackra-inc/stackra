/**
 * Stackra file contract:
 * Purpose: unit tests of `compileWorkerOrmFunctions` (STA-3765): with gen's stand-in types present it bundles the
 *          member's registrations with the compiler, writes `compileOrmFunctions`' module over the stand-in, prints one
 *          line and removes the bundle; without them (no Hyperdrive boot) it does nothing; a `@stackra/database/node`
 *          with no compiler, or a failing bundle, is refused naming the member, and the bundle is still removed.
 * Boundary: test only; the bundle and load are fakes (no esbuild, no MikroORM), and the member is a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 and 3).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { WORKER_FILES } from "@stackra/gen";
import { describe, expect, it } from "@stackra/testing";

import { compileWorkerOrmFunctions } from "#node/runway-deploy/functions/compile-worker-orm-functions.function";
import type { OrmCompileDeps } from "#node/runway-deploy/types/orm-compile-deps.type";

/** A member folder after gen; `hyperdrive` writes the stand-in's types, as gen does for a Hyperdrive boot. */
function member(hyperdrive: boolean): string {
  const folder = mkdtempSync(join(tmpdir(), "stackra-orm-compile-"));
  mkdirSync(join(folder, ".stackra/gen"), { recursive: true });
  mkdirSync(join(folder, ".stackra/worker"), { recursive: true });
  writeFileSync(join(folder, WORKER_FILES.ormFunctions), "export default undefined;\n");
  if (hyperdrive) writeFileSync(join(folder, WORKER_FILES.ormFunctionTypes), "export {};\n");
  return folder;
}

/** Records what was bundled and answers a compiler, or none. */
function fakes(
  compiler: boolean,
  bundled: { contents?: string; outfile?: string } = {},
): OrmCompileDeps {
  return {
    bundle: async (_folder, contents, outfile) => {
      bundled.contents = contents;
      bundled.outfile = outfile;
      writeFileSync(outfile, "// bundle\n");
    },
    load: async () =>
      compiler
        ? {
            compileOrmFunctions: () => ({
              source: 'export default { __version: "7.2.5" };\n',
              count: 12,
              version: "7.2.5",
            }),
          }
        : {},
  };
}

describe(compileWorkerOrmFunctions, () => {
  it("writes the compiled module over gen's stand-in and removes the bundle", async () => {
    const folder = member(true);
    const lines: string[] = [];
    const bundled: { contents?: string; outfile?: string } = {};
    const io = { out: (text: string) => lines.push(text), err: () => undefined, inherit: false };
    await expect(compileWorkerOrmFunctions(folder, io, fakes(true, bundled))).resolves.toBe(12);
    expect(readFileSync(join(folder, WORKER_FILES.ormFunctions), "utf8")).toContain("__version");
    // the registrations first, in the Worker entry's order, then the member's own compiler
    expect(bundled.contents).toMatch(
      /^import "#stackra\/registrations";\nexport \{ compileOrmFunctions \} from "@stackra\/database\/node";/,
    );
    expect(bundled.outfile?.startsWith(join(folder, ".stackra/worker"))).toBe(true);
    expect(existsSync(bundled.outfile ?? "")).toBe(false);
    expect(lines).toEqual([
      "  ✓ compiled 12 MikroORM 7.2.5 entity functions for the Workers boot\n",
    ]);
  });

  it("does nothing for a service whose Workers boot connects no Hyperdrive database", async () => {
    const folder = member(false);
    const io = { out: () => undefined, err: () => undefined, inherit: false };
    await expect(compileWorkerOrmFunctions(folder, io, fakes(true))).resolves.toBeUndefined();
    expect(readFileSync(join(folder, WORKER_FILES.ormFunctions), "utf8")).toBe(
      "export default undefined;\n",
    );
  });

  it("refuses a database package with no compiler and a failed bundle, and still removes the bundle", async () => {
    const io = { out: () => undefined, err: () => undefined, inherit: false };
    const folder = member(true);
    const bundled: { outfile?: string } = {};
    await expect(compileWorkerOrmFunctions(folder, io, fakes(false, bundled))).rejects.toThrow(
      "exports no compileOrmFunctions: update @stackra/database",
    );
    expect(existsSync(bundled.outfile ?? "")).toBe(false);
    const failing: OrmCompileDeps = {
      bundle: async () => {
        throw new Error('Could not resolve "#stackra/registrations"');
      },
      load: async () => ({}),
    };
    await expect(compileWorkerOrmFunctions(folder, io, failing)).rejects.toThrow(
      `could not compile MikroORM's entity functions for the Worker of ${folder}`,
    );
  });
});
