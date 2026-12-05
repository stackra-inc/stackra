/**
 * Stackra file contract:
 * Purpose: unit tests of `writeGeneratedFiles`: a plan of new files and one update lands whole, with no temporary file
 *          left; and when a step fails after some files are in place (here the second link), every file this call
 *          placed is removed, the updated file gets its old text back, no temporary file stays and the new folders
 *          are gone (review M1).
 * Boundary: test only; a throwaway member in the OS temp directory. `linkSync` of `node:fs` is wrapped in a spy that
 *           runs the real call unless a test makes one call fail.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7 (review M1).
 */
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import type * as NodeFs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { writeGeneratedFiles } from "#node/functions/write-generated-files.function";
import type { GeneratedFile } from "#node/types/generated-file.type";

// The real `linkSync` behind a spy, so a test can make one call fail.
vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof NodeFs>();
  return { ...actual, linkSync: vi.fn(actual.linkSync) };
});

let member: string;

beforeEach(() => {
  member = realpathSync(mkdtempSync(join(tmpdir(), "stackra-writer-")));
  writeFileSync(join(member, "package.json"), "old\n");
});

/** The real `node:fs`, whose `linkSync` every test starts from again. */
const actualFs = await vi.importActual<typeof NodeFs>("node:fs");

afterEach(() => {
  vi.mocked(linkSync).mockClear();
  vi.mocked(linkSync).mockImplementation(actualFs.linkSync);
  rmSync(member, { recursive: true, force: true });
});

/** Every entry under `folder`, relative and sorted, folders included. */
function entries(folder: string, prefix = ""): string[] {
  return readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) => [
      `${prefix}${entry.name}`,
      ...(entry.isDirectory() ? entries(join(folder, entry.name), `${prefix}${entry.name}/`) : []),
    ])
    .toSorted();
}

const PLAN: readonly GeneratedFile[] = [
  { path: "package.json", status: "update", previous: "old\n", content: "new\n" },
  { path: "src/modules/notes/models/note.model.ts", status: "create", content: "model\n" },
  {
    path: "src/modules/notes/database/migrations/0001-create-notes.migration.ts",
    status: "create",
    content: "m\n",
  },
  { path: "src/modules/notes/access/note.permissions.ts", status: "keep", content: "" },
];

describe("writeGeneratedFiles", () => {
  it("writes the whole plan and leaves no temporary file", () => {
    writeGeneratedFiles(member, PLAN);
    expect(readFileSync(join(member, "package.json"), "utf8")).toBe("new\n");
    expect(entries(member).filter((entry) => entry.includes("stackra-tmp"))).toEqual([]);
    expect(readFileSync(join(member, "src/modules/notes/models/note.model.ts"), "utf8")).toBe(
      "model\n",
    );
  });

  it("removes what it placed and restores the update when a later step fails", () => {
    let calls = 0;
    vi.mocked(linkSync).mockImplementation((from, to) => {
      calls += 1;
      if (calls === 2)
        throw Object.assign(new Error("EEXIST: file already exists"), { code: "EEXIST" });
      // The real link for the first call, through a fresh copy of the file's text.
      writeFileSync(to, readFileSync(from));
    });
    expect(() => writeGeneratedFiles(member, PLAN)).toThrow("EEXIST");
    expect(entries(member)).toEqual(["package.json"]);
    expect(readFileSync(join(member, "package.json"), "utf8")).toBe("old\n");
  });

  it("falls back to a rename where the file system has no hard links, and still rolls back", () => {
    vi.mocked(linkSync).mockImplementation(() => {
      throw Object.assign(new Error("EPERM: operation not permitted, link"), { code: "EPERM" });
    });
    writeGeneratedFiles(member, PLAN);
    expect(readFileSync(join(member, "package.json"), "utf8")).toBe("new\n");
    expect(readFileSync(join(member, "src/modules/notes/models/note.model.ts"), "utf8")).toBe(
      "model\n",
    );
    expect(entries(member).filter((entry) => /stackra-(tmp|backup)/.test(entry))).toEqual([]);
    // A file that appeared since the check is never replaced by the fallback, and the call rolls back.
    rmSync(join(member, "src"), { recursive: true });
    writeFileSync(join(member, "package.json"), "old\n");
    mkdirSync(join(member, "src/modules/notes/database/migrations"), { recursive: true });
    writeFileSync(
      join(member, "src/modules/notes/database/migrations/0001-create-notes.migration.ts"),
      "mine\n",
    );
    expect(() => writeGeneratedFiles(member, PLAN)).toThrow("EEXIST");
    expect(readFileSync(join(member, "package.json"), "utf8")).toBe("old\n");
    expect(
      readFileSync(
        join(member, "src/modules/notes/database/migrations/0001-create-notes.migration.ts"),
        "utf8",
      ),
    ).toBe("mine\n");
    expect(entries(member).filter((entry) => /stackra-(tmp|backup)|models/.test(entry))).toEqual(
      [],
    );
  });

  it("removes the new folders when a folder on the way is a file", () => {
    mkdirSync(join(member, "src/modules/notes"), { recursive: true });
    writeFileSync(join(member, "src/modules/notes/database"), "");
    expect(() => writeGeneratedFiles(member, PLAN)).toThrow("not a real folder");
    expect(entries(member)).toEqual([
      "package.json",
      "src",
      "src/modules",
      "src/modules/notes",
      "src/modules/notes/database",
    ]);
    expect(readFileSync(join(member, "package.json"), "utf8")).toBe("old\n");
  });
});
