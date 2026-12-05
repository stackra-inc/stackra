/**
 * Stackra file contract:
 * Purpose: the integration half of lesson L156: a package fresh from `stackra new package <name> --entries … --data`
 *          passes gen (no refusal, and its test config passes with no tests yet) and tsc, and its `build` stops with
 *          one line that names the next step instead of tsdown's "No input files".
 * Boundary: renders inside this checkout under `<repo>/.stackra/scaffold-int-*` (git-ignored) at a
 *           `packages/<category>/<name>` path, links the CLI package's `node_modules` in place of an install, runs
 *           gen's `generate`, then `tsc --noEmit` and `tsdown` as child processes, and removes the folder. The
 *           integration tier (`test:int`), since it runs the real tools for several seconds; oxlint and validate's
 *           rules run in the unit suite (`scaffold-core-checks.test.ts`). Needs no Docker.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (decision 1: test tiers); ADR 0295 (decision 5); lesson
 *                     L156; STA-3262.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { generate } from "@stackra/gen/node";
import { describe, expect, it } from "@stackra/testing";

import { scaffold } from "#node/scaffold/functions/scaffold.function";

/** The core checkout this suite runs in: the templates come from it. */
const ROOT = fileURLToPath(new URL("../../../../../../../../", import.meta.url));
/** The CLI package's installed dependencies, which stand in for the fresh package's install. */
const MODULES = fileURLToPath(new URL("../../../../../node_modules", import.meta.url));

describe("a fresh package from the scaffold (L156)", () => {
  it("passes gen and tsc, and its build names the next step in one line", async () => {
    mkdirSync(join(ROOT, ".stackra"), { recursive: true });
    const root = mkdtempSync(join(ROOT, ".stackra", "scaffold-int-"));
    try {
      const { dest } = scaffold({
        kind: "package",
        name: "loyalty-kit",
        category: "commerce",
        description: "Loyalty points for a shop.",
        summary: "Reach for it to award and spend loyalty points.",
        home: ROOT,
        root,
        entries: "react,native",
        data: true,
        format: false,
      });
      symlinkSync(MODULES, join(dest, "node_modules"), "dir");

      const result = await generate(dest);
      expect(result.errors).toEqual([]);
      // No source, so no tests yet: gen's test config passes rather than failing on "No test files found".
      expect(readFileSync(join(dest, ".stackra/vitest.config.ts"), "utf8")).toContain(
        "passWithNoTests: true",
      );

      // tsc exits non-zero on any error, which throws here with its output.
      execFileSync(join(MODULES, ".bin/tsc"), ["--noEmit", "-p", dest], { encoding: "utf8" });

      const build = spawnSync(join(MODULES, ".bin/tsdown"), [], { cwd: dest, encoding: "utf8" });
      expect(build.status).toBe(1);
      expect(build.stderr).toContain(
        "@stackra/loyalty-kit has nothing to build yet: add your first file in src/, then its package.json export " +
          "and its entry in tsdown.config.ts.\n",
      );
      expect(build.stderr).not.toContain("No input files");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
