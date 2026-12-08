/**
 * Stackra file contract:
 * Purpose: unit tests of `parseFolderListing` and of `LIST_FOLDER_SCRIPT` run by a real `sh`: files and folders with
 *          their sizes, hidden entries, paths sorted and normalised, exit 2 for a missing folder, unreadable lines
 *          skipped.
 * Boundary: test only; the script runs in a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 2: files).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { LIST_FOLDER_SCRIPT } from "#core/constants/list-folder-script.constant";
import { parseFolderListing } from "#core/functions/parse-folder-listing.function";

describe(parseFolderListing, () => {
  it("reads what the listing script prints for a real folder", () => {
    const root = mkdtempSync(join(tmpdir(), "listing-"));
    writeFileSync(join(root, "b.txt"), "hello");
    writeFileSync(join(root, ".env"), "x");
    mkdirSync(join(root, "src"));
    const listed = spawnSync("sh", ["-c", LIST_FOLDER_SCRIPT, "sh", `${root}/`], {
      encoding: "utf8",
    });
    expect(listed.status).toBe(0);
    expect(parseFolderListing(listed.stdout)).toEqual([
      { path: `${root}/.env`, kind: "file", size: 1 },
      { path: `${root}/b.txt`, kind: "file", size: 5 },
      { path: `${root}/src`, kind: "directory", size: 0 },
    ]);
    expect(spawnSync("sh", ["-c", LIST_FOLDER_SCRIPT, "sh", join(root, "none")]).status).toBe(2);
  });

  it("skips lines it cannot read", () => {
    expect(parseFolderListing("x\t1\t/a\nf\t\t\n\nf\tnope\t/b\n")).toEqual([
      { path: "/b", kind: "file", size: 0 },
    ]);
  });
});
