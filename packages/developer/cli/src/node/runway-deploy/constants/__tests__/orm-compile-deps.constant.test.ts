/**
 * Stackra file contract:
 * Purpose: unit tests of `ORM_COMPILE_DEPS.load` (STA-3765): each load runs the bundle's `compileOrmFunctions` in a
 *          fresh Node process, so a second compile in the same CLI process (`stackra dev` re-exporting after an edit)
 *          never sees the entities the first one registered; the child gets none of the CLI's tokens; a bundle with no
 *          compiler answers none; a bundle that throws is refused with the child's own message; and no result file is
 *          left behind.
 * Boundary: test only. The "bundles" are tiny hand-written ES modules in a temporary folder (no esbuild, no
 *           MikroORM); each one keeps a counter on `globalThis`, which a same-process import would share.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 and 3).
 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { ORM_COMPILE_DEPS } from "#node/runway-deploy/constants/orm-compile-deps.constant";

/** A bundle whose compiler counts its runs on `globalThis` and reports a variable the child should not see. */
const COUNTING = [
  "export function compileOrmFunctions() {",
  "  globalThis.ormCompileRuns = (globalThis.ormCompileRuns ?? 0) + 1;",
  '  return { source: "export default {};\\n", count: globalThis.ormCompileRuns, version: String(process.env.STACKRA_TEST_TOKEN) };',
  "}",
  "",
].join("\n");

/** Writes `source` as a bundle in a fresh temporary folder and answers its path. */
function bundle(source: string): string {
  const file = join(mkdtempSync(join(tmpdir(), "stackra-orm-load-")), "orm-compile.mjs");
  writeFileSync(file, source);
  return file;
}

describe("ORM_COMPILE_DEPS.load", () => {
  it("runs every compile in a fresh process that holds none of the CLI's tokens", async () => {
    const file = bundle(COUNTING);
    process.env["STACKRA_TEST_TOKEN"] = "not-for-the-child";
    try {
      const first = await ORM_COMPILE_DEPS.load(file);
      const second = await ORM_COMPILE_DEPS.load(file);
      // one run per process: an in-process import would have counted 2 the second time
      expect(first.compileOrmFunctions?.().count).toBe(1);
      expect(second.compileOrmFunctions?.().count).toBe(1);
      expect(second.compileOrmFunctions?.().version).toBe("undefined");
      expect((globalThis as { ormCompileRuns?: number }).ormCompileRuns).toBeUndefined();
      expect(existsSync(`${file}.result.json`)).toBe(false);
    } finally {
      delete process.env["STACKRA_TEST_TOKEN"];
    }
  }, 30_000);

  it("answers no compiler for a bundle that exports none", async () => {
    await expect(ORM_COMPILE_DEPS.load(bundle("export const other = 1;\n"))).resolves.toEqual({});
  }, 30_000);

  it("refuses a bundle whose compile throws, with the child's message", async () => {
    const file = bundle(
      'export function compileOrmFunctions() { throw new Error("Duplicate entity names"); }\n',
    );
    await expect(ORM_COMPILE_DEPS.load(file)).rejects.toThrow("Duplicate entity names");
    expect(existsSync(`${file}.result.json`)).toBe(false);
  }, 30_000);
});

describe("ORM_COMPILE_DEPS.bundle", () => {
  it("bundles a member that does not resolve wrangler, with the CLI's own esbuild", async () => {
    const folder = mkdtempSync(join(tmpdir(), "stackra-orm-bundle-"));
    writeFileSync(
      join(folder, "package.json"),
      JSON.stringify({ name: "no-wrangler", type: "module" }),
    );
    writeFileSync(join(folder, "local.ts"), "export const answer = 42;\n");
    const outfile = join(folder, "orm-compile.mjs");
    await ORM_COMPILE_DEPS.bundle(
      folder,
      'import { answer } from "./local.ts";\nexport function compileOrmFunctions() { return { source: String(answer), count: 1, version: "test" }; }\n',
      outfile,
    );
    expect(existsSync(outfile)).toBe(true);
    expect(readFileSync(outfile, "utf8")).toContain("answer");
  });
});
