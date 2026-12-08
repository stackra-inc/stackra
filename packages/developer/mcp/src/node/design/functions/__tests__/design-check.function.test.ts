/**
 * Stackra file contract:
 * Purpose: unit tests of `designCheck`: a path outside the working directory, however written, and a link inside it
 *          that points outside (a board or a tsconfig) are refused before anything is read; a missing path and an unknown tsconfig fail by
 *          code; a board folder is checked from its nearest tsconfig, with the findings, the project folder and the
 *          note in the answer.
 * Boundary: test only; throwaway folders in the OS temp directory; the board check runs the workspace's installed
 *           `typescript`, linked into the fixture's node_modules.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { mkdirSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { designCheck } from "#node/design/functions/design-check.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources, iconRegistry, withDir, write } = DESIGN_FIXTURES;

/** The workspace's installed typescript package folder. */
const TYPESCRIPT = dirname(createRequire(import.meta.url).resolve("typescript/package.json"));

describe("designCheck", { timeout: 120_000 }, () => {
  it("refuses a path outside the working directory, however it is written", () => {
    withDir((dir) => {
      write(dir, { "app/boards/a.board.tsx": "export const B = 1;\n" });
      const sources = fakeSources(join(dir, "app"));
      for (const path of ["..", "../outside", "/etc/hosts", "/", dir])
        expect(designCheck({ path }, sources), path).toMatchObject({
          ok: false,
          error: { code: "outside-working-directory" },
        });
      expect(designCheck({ path: "nothing-here" }, sources)).toMatchObject({
        error: { code: "not-found" },
      });
      expect(designCheck({ path: "boards", tsconfig: "../../etc/passwd" }, sources)).toMatchObject({
        error: { code: "tsconfig-not-found" },
      });
    });
  });

  it("refuses a link inside the working directory that points outside", () => {
    withDir((dir) => {
      write(dir, { "outside/secret.tsx": "export const x = 1;\n", "cwd/.keep": "" });
      symlinkSync(join(dir, "outside"), join(dir, "cwd", "linked"));
      expect(
        designCheck({ path: "linked/secret.tsx" }, fakeSources(join(dir, "cwd"))),
      ).toMatchObject({
        ok: false,
        error: { code: "outside-working-directory" },
      });
      // A tsconfig inside that links to one outside is refused before the compiler reads it.
      write(dir, {
        "outside/tsconfig.json": "{}",
        "cwd/boards/a.board.tsx": "export const B = 1;\n",
      });
      symlinkSync(join(dir, "outside", "tsconfig.json"), join(dir, "cwd", "tsconfig.link.json"));
      expect(
        designCheck(
          { path: "boards", tsconfig: "tsconfig.link.json" },
          fakeSources(join(dir, "cwd")),
        ),
      ).toMatchObject({ ok: false, error: { code: "tsconfig-not-found" } });
    });
  });

  it("checks a board folder from its nearest tsconfig and answers the findings", () => {
    withDir((dir) => {
      mkdirSync(join(dir, "node_modules", ".bin"), { recursive: true });
      symlinkSync(TYPESCRIPT, join(dir, "node_modules", "typescript"));
      symlinkSync("../typescript/bin/tsc", join(dir, "node_modules", ".bin", "tsc"));
      write(dir, {
        "node_modules/@stackra/ui/src/react/icon/ui-icons.constant.ts": iconRegistry(["check"]),
        "web/tsconfig.json": JSON.stringify({
          compilerOptions: { strict: true, skipLibCheck: true, noEmit: true, types: [] },
          include: ["boards"],
        }),
        "web/boards/items.ts": 'export const items = [{ icon: "sigma" }, { icon: "check" }];\n',
      });
      const doc = designCheck({ path: "web/boards" }, fakeSources(dir));

      expect(doc).toMatchObject({
        ok: false,
        path: "web/boards",
        projectFolder: join(dir, "web"),
        errors: 1,
        files: ["boards/items.ts"],
      });
      expect(doc["findings"]).toEqual([
        expect.objectContaining({ file: "boards/items.ts", line: 1, rule: "unknown-icon" }),
      ]);
      expect(doc["note"]).toMatch(/--noEmit/);
    });
  });
});
