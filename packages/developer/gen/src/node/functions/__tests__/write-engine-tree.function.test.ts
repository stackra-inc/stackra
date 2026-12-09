/**
 * Stackra file contract:
 * Purpose: unit tests of `writeEngineTree`: the engine root links each member entry beside the engine files, makes
 *          the folders that hold an engine file real (their other entries linked), writes only changed files, deletes
 *          an engine file a later run no longer produces and a link whose member entry is gone, keeps the engine's
 *          own folders, never links an older Stackra's engine output or the member's `.gitignore` from the member,
 *          and writes nothing in the member.
 * Boundary: test only; writes a temporary member and engine root under the OS temp folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { writeEngineTree } from "#node/functions/write-engine-tree.function";

let scratch: string;
let member: string;
let engine: string;

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "write-engine-tree-"));
  member = join(scratch, "repo", "services", "shop");
  engine = join(scratch, "cache", "services", "shop");
  for (const folder of ["src", ".stackra/entry", ".stackra/tests", "node_modules"])
    mkdirSync(join(member, folder), { recursive: true });
  writeFileSync(join(member, "package.json"), "{}\n");
  writeFileSync(join(member, ".stackra/entry/server.ts"), "export {};\n");
  writeFileSync(join(member, ".stackra/tests/unit.test.ts"), "export {};\n");
});

afterEach(() => rmSync(scratch, { recursive: true, force: true }));

/** The engine files of a run: the app file, one service file, and the wiring config under `.stackra/`. */
const FILES = [
  { path: "encore.app", content: '{ "id": "", "lang": "typescript" }\n' },
  { path: "stackra-encore/shop/api.ts", content: "export const api = 1;\n" },
  { path: ".stackra/vitest.wiring.config.ts", content: "export default {};\n" },
];

describe("writeEngineTree", () => {
  it("links the member beside the engine files and writes them, changing nothing on a second run", () => {
    const before = readdirSync(member).toSorted();
    expect(writeEngineTree(member, engine, FILES).toSorted()).toEqual(
      FILES.map((file) => file.path).toSorted(),
    );
    for (const name of ["src", "node_modules", "package.json"]) {
      expect(lstatSync(join(engine, name)).isSymbolicLink(), name).toBe(true);
      expect(readlinkSync(join(engine, name))).toBe(join(member, name));
    }
    // `.stackra` holds an engine file, so it is real, and its other entries are links into the member's.
    expect(lstatSync(join(engine, ".stackra")).isDirectory()).toBe(true);
    expect(readlinkSync(join(engine, ".stackra/entry"))).toBe(join(member, ".stackra/entry"));
    expect(readFileSync(join(engine, "stackra-encore/shop/api.ts"), "utf8")).toBe(
      "export const api = 1;\n",
    );
    expect(writeEngineTree(member, engine, FILES)).toEqual([]);
    // Nothing is written in the member.
    expect(readdirSync(member).toSorted()).toEqual(before);
    expect(existsSync(join(member, ".stackra/vitest.wiring.config.ts"))).toBe(false);
  });

  it("deletes what a later run no longer produces and a link whose member entry is gone, keeping the engine's own", () => {
    writeEngineTree(member, engine, FILES);
    mkdirSync(join(engine, ".encore"));
    rmSync(join(member, "package.json"));
    const later = FILES.filter((file) => file.path !== ".stackra/vitest.wiring.config.ts");
    expect(writeEngineTree(member, engine, later)).toEqual([".stackra/vitest.wiring.config.ts"]);
    expect(existsSync(join(engine, ".stackra/vitest.wiring.config.ts"))).toBe(false);
    expect(lstatSync(join(engine, ".stackra")).isSymbolicLink()).toBe(true);
    expect(existsSync(join(engine, "package.json"))).toBe(false);
    expect(existsSync(join(engine, ".encore"))).toBe(true);
    writeFileSync(join(engine, "stackra-encore/shop/gone.ts"), "export {};\n");
    expect(writeEngineTree(member, engine, later)).toEqual(["stackra-encore/shop/gone.ts"]);
  });

  it("never links an older Stackra's engine output or the member's .gitignore", () => {
    mkdirSync(join(member, "stackra-encore/shop"), { recursive: true });
    writeFileSync(join(member, "stackra-encore/shop/old.ts"), "export {};\n");
    writeFileSync(join(member, "encore.app"), "{}\n");
    writeFileSync(join(member, ".gitignore"), "/encore.gen\n");
    writeEngineTree(member, engine, FILES);
    expect(existsSync(join(engine, "stackra-encore/shop/old.ts"))).toBe(false);
    expect(lstatSync(join(engine, "encore.app")).isFile()).toBe(true);
    // The engine writes its own .gitignore in its app root; a link would carry that write into the member.
    expect(existsSync(join(engine, ".gitignore"))).toBe(false);
  });
});
