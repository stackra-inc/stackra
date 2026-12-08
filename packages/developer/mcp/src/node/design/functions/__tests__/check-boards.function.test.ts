/**
 * Stackra file contract:
 * Purpose: unit tests of `checkBoards` with the real compiler: a clean board passes and a type error fails with its
 *          file and code; a solution tsconfig is followed through its references, and a file none reaches is an error
 *          (SW-04), and a reference that leaves the root is never followed; node_modules above the project is found for
 *          the compiler and the icon names (SW-08); a missing, crashing or hung compiler (stopped after `timeoutMs`) is
 *          an `environment` error, never a pass; the app's own icon names come from the options
 *          or `stackra.config.json`, and a bad config is an error (SW-14); an empty folder is a finding (SW-31); an
 *          incremental project that would emit is checked without writing anything (SW-37).
 * Boundary: test only; throwaway projects in the OS temp directory whose node_modules link the workspace's installed
 *           `typescript` (never copied) and hold a fake `@stackra/ui` icon registry.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { chmodSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { BOARD_ENVIRONMENT_RULE } from "#node/design/constants/board-environment-rule.constant";
import { checkBoards } from "#node/design/functions/check-boards.function";
import type { BoardCheckReport } from "#node/design/types/board-check-report.type";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { iconRegistry, withDir, write } = DESIGN_FIXTURES;

/** The workspace's installed typescript package folder. */
const TYPESCRIPT = dirname(createRequire(import.meta.url).resolve("typescript/package.json"));

/** A node_modules in `dir` with the linked compiler and a fake @stackra/ui registering `icons`. */
function install(dir: string, icons: readonly string[] = ["check", "list"]): void {
  mkdirSync(join(dir, "node_modules", ".bin"), { recursive: true });
  symlinkSync(TYPESCRIPT, join(dir, "node_modules", "typescript"));
  symlinkSync("../typescript/bin/tsc", join(dir, "node_modules", ".bin", "tsc"));
  write(dir, {
    "node_modules/@stackra/ui/src/react/icon/ui-icons.constant.ts": iconRegistry(icons),
  });
}

const COMPILER = {
  target: "ES2022",
  module: "ESNext",
  moduleResolution: "bundler",
  strict: true,
  skipLibCheck: true,
  types: [],
};
const tsconfig = (include: string[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ compilerOptions: { ...COMPILER, ...extra }, include });
const typeErrors = (report: BoardCheckReport) =>
  report.findings.filter((finding) => finding.rule === "type-check");

/** The files under `dir` outside node_modules, as paths from it. */
function listing(dir: string, from = ""): string[] {
  return readdirSync(join(dir, from), { withFileTypes: true }).flatMap((entry) => {
    const path = from === "" ? entry.name : `${from}/${entry.name}`;
    if (entry.name === "node_modules") return [];
    return entry.isDirectory() ? [path, ...listing(dir, path)] : [path];
  });
}

describe("checkBoards", { timeout: 120_000 }, () => {
  it("passes a clean file, fails a type error, and follows a solution config (SW-04)", () => {
    withDir((dir) => {
      install(dir);
      write(dir, {
        "tsconfig.json": JSON.stringify({
          files: [],
          references: [{ path: "./tsconfig.app.json" }],
        }),
        "tsconfig.app.json": tsconfig(["src"]),
        "src/a.ts": 'export const n: number = "not a number";\n',
        "src/ok.ts": 'export const m: number = 1;\nexport const item = { icon: "check" };\n',
        "other/b.ts": "export const k = 1;\n",
      });
      const bad = checkBoards(dir, ["src/a.ts"], { noEmit: true });
      expect(bad.ok).toBe(false);
      expect(typeErrors(bad)).toContainEqual(
        expect.objectContaining({ file: "src/a.ts", message: expect.stringContaining("TS2322") }),
      );
      const clean = checkBoards(dir, ["src/ok.ts"], { noEmit: true });
      expect(clean.findings).toEqual([]);
      expect(clean).toMatchObject({ ok: true, files: ["src/ok.ts"], icons: { registered: 2 } });
      const missed = checkBoards(dir, ["other/b.ts"], { noEmit: true });
      expect(missed.ok).toBe(false);
      expect(typeErrors(missed)[0]?.message).toMatch(/solution config/);
    });
  });

  it("finds node_modules above the project for the compiler and the icon names (SW-08)", () => {
    withDir((dir) => {
      install(dir);
      const app = join(dir, "packages/app");
      write(app, {
        "tsconfig.json": tsconfig(["src"]),
        "src/ok.ts": 'export const item = { icon: "check" };\n',
      });
      expect(checkBoards(app, ["src"], { noEmit: true })).toMatchObject({
        ok: true,
        findings: [],
        icons: { registered: 2 },
      });
    });
  });

  it("reports a missing or crashing compiler as an environment error, never a pass", () => {
    withDir((dir) => {
      write(dir, { "tsconfig.json": tsconfig(["src"]), "src/a.ts": "export const n = 1;\n" });
      const none = checkBoards(dir, ["src"], { noEmit: true });
      expect(none.ok).toBe(false);
      expect(none.findings).toContainEqual(
        expect.objectContaining({
          rule: BOARD_ENVIRONMENT_RULE,
          severity: "error",
          message: expect.stringMatching(/tsc not found/),
        }),
      );
      mkdirSync(join(dir, "node_modules", ".bin"), { recursive: true });
      writeFileSync(join(dir, "node_modules", ".bin", "tsc"), "#!/bin/sh\necho boom >&2\nexit 3\n");
      chmodSync(join(dir, "node_modules", ".bin", "tsc"), 0o755);
      const crashed = checkBoards(dir, ["src"], { noEmit: true });
      expect(crashed.ok).toBe(false);
      expect(crashed.findings).toContainEqual(
        expect.objectContaining({
          rule: BOARD_ENVIRONMENT_RULE,
          message: expect.stringMatching(/did not complete.*boom/),
        }),
      );
      // A compiler that hangs is stopped after timeoutMs and reported, so the caller (the MCP server) never hangs.
      writeFileSync(join(dir, "node_modules", ".bin", "tsc"), "#!/bin/sh\nexec sleep 30\n");
      const hung = checkBoards(dir, ["src"], { noEmit: true, timeoutMs: 300 });
      expect(hung.ok).toBe(false);
      expect(hung.findings).toContainEqual(
        expect.objectContaining({
          rule: BOARD_ENVIRONMENT_RULE,
          message: expect.stringMatching(/did not finish within 300 ms/),
        }),
      );
    });
  });

  it("never follows a solution config's reference out of the root", () => {
    withDir((dir) => {
      install(dir);
      const app = join(dir, "app");
      write(dir, {
        // A config outside the project that would reach its file: following it would type-check from outside.
        "outside/tsconfig.json": tsconfig(["../app/src"]),
      });
      write(app, {
        "tsconfig.json": JSON.stringify({
          files: [],
          references: [{ path: "../outside" }],
        }),
        "src/ok.ts": "export const m: number = 1;\n",
      });
      const report = checkBoards(app, ["src/ok.ts"], { noEmit: true });
      expect(report.ok).toBe(false);
      expect(report.typeCheck.command).not.toContain("outside");
      expect(typeErrors(report)[0]?.message).toMatch(/reaches no files|solution config/);
    });
  });

  it("takes the app's own icon names from the options or stackra.config.json (SW-14)", () => {
    withDir((dir) => {
      install(dir);
      write(dir, {
        "tsconfig.json": tsconfig(["src"]),
        "src/items.ts": 'export const items = [{ icon: "sigma" }, { icon: "check" }];\n',
      });
      const unknown = checkBoards(dir, ["src"], { noEmit: true });
      expect(unknown.findings.map((finding) => [finding.rule, finding.line])).toEqual([
        ["unknown-icon", 1],
      ]);
      expect(checkBoards(dir, ["src"], { noEmit: true, extraIcons: ["sigma"] }).findings).toEqual(
        [],
      );
      write(dir, { "stackra.config.json": '{ "icons": ["sigma"], }' });
      expect(checkBoards(dir, ["src"], { noEmit: true }).findings).toEqual([]);
      write(dir, { "stackra.config.json": '{ "icons": "sigma" }' });
      const broken = checkBoards(dir, ["src"], { noEmit: true });
      expect(broken.ok).toBe(false);
      expect(broken.findings).toContainEqual(
        expect.objectContaining({
          file: "stackra.config.json",
          message: expect.stringMatching(/could not be read/),
        }),
      );
    });
  });

  it("reports an empty folder and names a file of another kind (SW-31)", () => {
    withDir((dir) => {
      install(dir);
      write(dir, { "tsconfig.json": tsconfig(["boards"]), "boards/readme.md": "nothing here\n" });
      const report = checkBoards(dir, ["boards"], { noEmit: true });
      expect(report.ok).toBe(false);
      expect(report.findings).toContainEqual(
        expect.objectContaining({
          rule: "path",
          message: expect.stringMatching(/nothing was checked/),
        }),
      );
      write(dir, { "boards/old.jsx": "export const x = 1;\n" });
      expect(checkBoards(dir, ["boards"], { noEmit: true }).findings).toContainEqual(
        expect.objectContaining({ rule: "path", severity: "warning", file: "boards/old.jsx" }),
      );
      expect(checkBoards(dir, ["../elsewhere"], { noEmit: true }).findings).toContainEqual(
        expect.objectContaining({ rule: "path", message: "This path is outside the root." }),
      );
    });
  });

  it("writes nothing, not even tsbuildinfo, for an incremental project that would emit (SW-37)", () => {
    withDir((dir) => {
      install(dir);
      write(dir, {
        "tsconfig.json": tsconfig(["src"], { incremental: true, outDir: "dist" }),
        "src/a.ts": "export const n: number = 1;\n",
        "src/bad.ts": 'export const n: number = "x";\n',
      });
      const before = listing(dir).toSorted();
      expect(checkBoards(dir, ["src/a.ts"], { noEmit: true }).findings).toEqual([]);
      expect(typeErrors(checkBoards(dir, ["src"], { noEmit: true }))).not.toEqual([]);
      expect(listing(dir).toSorted()).toEqual(before);
    });
  });
});
