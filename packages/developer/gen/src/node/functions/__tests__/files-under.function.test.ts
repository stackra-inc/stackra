/**
 * Stackra file contract:
 * Purpose: unit tests of `filesUnder`: files are listed relative and sorted, dot entries skipped, and every entry is
 *          checked with `lstat`, so a link to a folder is one entry that is never walked and a broken link is listed
 *          rather than a crash (review M4 of plan item V2).
 * Boundary: test only; writes a small tree with links under the system temporary folder and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); plan item V2.
 */
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { filesUnder } from "#node/functions/files-under.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-files-under-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("filesUnder", () => {
  it("lists links as entries without following them, and a broken link without a crash", () => {
    mkdirSync(join(root, "tree/inner"), { recursive: true });
    mkdirSync(join(root, "outside"));
    writeFileSync(join(root, "tree/inner/a.ts"), "export {};\n");
    writeFileSync(join(root, "tree/.hidden"), "x\n");
    writeFileSync(join(root, "outside/b.ts"), "export {};\n");
    symlinkSync(join(root, "outside"), join(root, "tree/to-folder"));
    symlinkSync(join(root, "outside/b.ts"), join(root, "tree/to-file.ts"));
    symlinkSync(join(root, "missing.ts"), join(root, "tree/broken.ts"));
    // A link back up the tree would loop forever if it were followed.
    symlinkSync(join(root, "tree"), join(root, "tree/inner/loop"));
    expect(filesUnder(join(root, "tree"))).toEqual([
      "broken.ts",
      "inner/a.ts",
      "inner/loop",
      "to-file.ts",
      "to-folder",
    ]);
  });
});
