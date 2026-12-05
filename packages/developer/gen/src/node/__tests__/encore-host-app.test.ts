/**
 * Stackra file contract:
 * Purpose: tests of `generate` for a service inside an existing Encore app (STA-2932), on the golden `service` shop
 *          with the `encore-host-app` overlay (`services/encore.app`, the app's tsconfig.json, a hand-written
 *          `services/plain`): the member gets no `encore.app` and the app's tsconfig gets its `#` paths; its
 *          `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` output is committed, so `--check` reports a missing
 *          file there, a changed one, a leftover in `stackra-encore/` and a drifted tsconfig block, and a write run
 *          restores them and deletes the leftover gen wrote (its header says so) while an authored file there is kept
 *          and warned as `generated_folder_authored_file`, and the runtime's `.encore/` folders survive (plan item V2);
 *          a link there (to a file, to a folder, or broken) and a file that only quotes gen's notice below its header
 *          are kept and warned too, never followed, read or a crash (review M4, L1); an `encore.app` an earlier run wrote at the member root is reported
 *          and deleted, an authored one is `service_app_nested`; a runtime dependency the app's package.json leaves out
 *          is `host_app_dependency_missing`; git ignoring the committed output is the warning
 *          `runtime_output_ignored`.
 *          Each case's workspace is removed after it, so no case leaves a file behind, the dangling `broken.ts` link
 *          among them (`stackra validate` crashed with ENOENT on it when it ran after the tests, STA-3274).
 * Boundary: test only; copies the golden inputs to a fresh `mkdtempSync` workspace inside this run's own
 *           `mkdtempSync` folder under `.cache/encore-host-app/` (gitignored; under gen, not the system temp folder, so
 *           the copy still resolves types through gen's own `node_modules`) and runs gen there; the ignore case runs
 *           `git init` in its own copy. A `run-*` folder older than an hour (a killed run's) is removed at the start. Every
 *           workspace is removed after its case and the run's folder after the last
 *           case, the repository's temp-folder pattern (`mkdtempSync` with `afterEach` and `rmSync`). Nothing else
 *           outside this run's folder is touched, so a live concurrent run's workspaces are never deleted.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-11-30); ADR 0294 (decision 22: `--check`);
 *                     STA-2932; plan item V2 (A6).
 */
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "@stackra/testing";

import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { generate } from "#node/functions/generate.function";

/** Where the golden inputs live and where these copies run. */
const GOLDEN = fileURLToPath(new URL("../../../__golden__/", import.meta.url));
const CACHE = fileURLToPath(new URL("../../../.cache/encore-host-app/", import.meta.url));

/** This run's own folder under `CACHE` (`beforeAll`), so a second run on the checkout never shares it. */
let runFolder = "";

/** The workspaces the running case wrote, each removed after it (`afterEach` below). */
const workspaces: string[] = [];

/**
 * How old a `run-*` folder must be before a new run removes it: a run killed before `afterAll` leaves its folder (and the
 * dangling link one case writes), and an hour is far past any live run's length, so a concurrent run's folder is never
 * touched.
 */
const STALE_RUN_MS = 60 * 60 * 1000;

beforeAll(() => {
  mkdirSync(CACHE, { recursive: true });
  // Clear the folders of killed runs (older than STALE_RUN_MS), never one a concurrent run is still using.
  for (const entry of readdirSync(CACHE, { withFileTypes: true })) {
    const path = join(CACHE, entry.name);
    if (
      entry.isDirectory() &&
      entry.name.startsWith("run-") &&
      Date.now() - lstatSync(path).mtimeMs > STALE_RUN_MS
    )
      rmSync(path, { recursive: true, force: true });
  }
  runFolder = mkdtempSync(join(CACHE, "run-"));
});

// Every case removes what it wrote, its links included, so nothing of this run outlives it.
afterEach(() => {
  for (const workspace of workspaces.splice(0)) rmSync(workspace, { recursive: true, force: true });
});

afterAll(() => {
  rmSync(runFolder, { recursive: true, force: true });
});

/** Every file under `root`, relative and `/`-separated. */
function filesUnder(root: string): string[] {
  const found: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else found.push(relative(root, path).split(sep).join("/"));
    }
  };
  walk(root);
  return found;
}

/** Copies one golden input onto `target`, stripping `.golden` and writing `_modules/` as `node_modules/`. */
function copyInput(fixture: string, target: string): void {
  const input = join(GOLDEN, fixture, "input");
  for (const path of filesUnder(input)) {
    const out = path.replace(/\.golden$/, "").replace(/^_modules\//, "node_modules/");
    mkdirSync(dirname(join(target, out)), { recursive: true });
    cpSync(join(input, path), join(target, out));
  }
}

/** A fresh workspace with the shop inside the existing app `services/`; returns the shop's root. */
function hostedShop(): string {
  // A fresh folder per call inside this run's, so cases never share one; recorded for the `afterEach` removal.
  const workspace = mkdtempSync(join(runFolder, "workspace-"));
  workspaces.push(workspace);
  copyInput("service", workspace);
  copyInput("encore-host-app", workspace);
  return join(workspace, "services", "shop");
}

describe("generate for a service inside an existing Encore app (STA-2932)", () => {
  it(
    "commits the Encore output: a check fails on a missing, changed or leftover file and a drifted tsconfig",
    { timeout: 180_000 },
    async () => {
      const root = hostedShop();
      const tsconfig = join(root, "..", "tsconfig.json");
      const authored = readFileSync(tsconfig, "utf8");
      const first = await generate(root);
      expect(first.errors).toEqual([]);
      expect(first.changed).toEqual(
        expect.arrayContaining(["../tsconfig.json", "stackra-encore/shop/api.ts"]),
      );
      expect(existsSync(join(root, "encore.app"))).toBe(false);
      expect(readFileSync(tsconfig, "utf8")).toContain('"./shop/src/node/*.ts"');
      expect(await generate(root, { check: true })).toMatchObject({ errors: [], changed: [] });

      // Missing committed files: a clean clone of the app must already hold them.
      rmSync(join(root, "stackra-encore/shop/api.ts"));
      rmSync(join(root, ".stackra/gen/wiring.ts"));
      rmSync(join(root, ".stackra/entry/server.ts"));
      // A changed one, a leftover gen no longer writes, and the app's tsconfig without the block.
      writeFileSync(join(root, "stackra-encore/shop/http.ts"), "// edited by hand\n");
      writeFileSync(
        join(root, "stackra-encore/shop/gone.ts"),
        `// ${GENERATED_NOTICE}\nexport {};\n`,
      );
      // An authored file next to the generated ones, and the runtime's local identity in the app and the member
      // (plan item V2): gen deletes only what it wrote.
      writeFileSync(join(root, "stackra-encore/shop/mine.ts"), "export const mine = 1;\n");
      for (const folder of [root, join(root, "..")]) {
        mkdirSync(join(folder, ".encore"), { recursive: true });
        writeFileSync(join(folder, ".encore/manifest.json"), '{ "local_id": "x2b4" }\n');
      }
      writeFileSync(tsconfig, authored);
      const check = await generate(root, { check: true });
      expect([...check.changed].sort()).toEqual([
        "../tsconfig.json",
        ".stackra/entry/server.ts",
        ".stackra/gen/wiring.ts",
        "stackra-encore/shop/api.ts",
        "stackra-encore/shop/gone.ts",
        "stackra-encore/shop/http.ts",
      ]);
      expect(existsSync(join(root, "stackra-encore/shop/gone.ts"))).toBe(true);
      expect((check.warnings ?? []).map((warning) => [warning.code, warning.file])).toContainEqual([
        "generated_folder_authored_file",
        "stackra-encore/shop/mine.ts",
      ]);

      const restored = await generate(root);
      expect(restored.changed).not.toContain("stackra-encore/shop/mine.ts");
      expect(existsSync(join(root, "stackra-encore/shop/api.ts"))).toBe(true);
      expect(existsSync(join(root, "stackra-encore/shop/gone.ts"))).toBe(false);
      expect(readFileSync(join(root, "stackra-encore/shop/mine.ts"), "utf8")).toBe(
        "export const mine = 1;\n",
      );
      for (const folder of [root, join(root, "..")])
        expect(readFileSync(join(folder, ".encore/manifest.json"), "utf8")).toContain("x2b4");
      expect((await generate(root, { check: true })).changed).toEqual([]);
      // The hand-written service beside it is never touched.
      expect(readFileSync(join(root, "../plain/api.ts"), "utf8")).toContain('path: "/plain/ping"');
    },
  );

  it(
    "deletes an encore.app an earlier run wrote at the member root, and refuses an authored one",
    { timeout: 180_000 },
    async () => {
      const root = hostedShop();
      expect((await generate(root)).errors).toEqual([]);
      writeFileSync(
        join(root, "encore.app"),
        '{\n  "id": "golden-fixture",\n  "lang": "typescript"\n}\n',
      );
      expect((await generate(root, { check: true })).changed).toEqual(["encore.app"]);
      expect((await generate(root)).changed).toEqual(["encore.app"]);
      expect(existsSync(join(root, "encore.app"))).toBe(false);

      writeFileSync(
        join(root, "encore.app"),
        '{ "id": "own", "lang": "typescript", "global_cors": {} }\n',
      );
      const refused = await generate(root);
      expect(refused.errors.map((error) => [error.code, error.file])).toEqual([
        ["service_app_nested", "encore.app"],
      ]);
      expect(existsSync(join(root, "encore.app"))).toBe(true);
    },
  );

  it(
    "refuses a member whose runtime dependencies the app's package.json leaves out",
    { timeout: 180_000 },
    async () => {
      const root = hostedShop();
      const host = join(root, "..", "package.json");
      const manifest = JSON.parse(readFileSync(host, "utf8")) as {
        dependencies: Record<string, string>;
      };
      delete manifest.dependencies["@stackra/actions"];
      writeFileSync(host, JSON.stringify(manifest));
      const refused = await generate(root);
      expect(refused.errors.map((error) => [error.code, error.subject])).toEqual([
        ["host_app_dependency_missing", "@stackra/actions"],
      ]);
      expect(existsSync(join(root, "stackra-encore"))).toBe(false);
    },
  );

  it("warns when git ignores the committed output", { timeout: 180_000 }, async () => {
    const root = hostedShop();
    const workspace = join(root, "..", "..");
    execFileSync("git", ["init", "-q", workspace]);
    writeFileSync(join(workspace, ".gitignore"), "node_modules/\n.stackra/\n");
    const ignored = await generate(root);
    expect(ignored.errors).toEqual([]);
    expect((ignored.warnings ?? []).map((warning) => [warning.code, warning.severity])).toEqual([
      ["runtime_output_ignored", "warning"],
    ]);
    expect(ignored.warnings?.[0]?.file).toMatch(/^\.stackra\/(?:entry|gen)\//);

    writeFileSync(join(workspace, ".gitignore"), "node_modules/\n");
    expect((await generate(root)).warnings ?? []).toEqual([]);
  });

  it(
    "keeps a link (to a file, to a folder, broken) and a file quoting the notice in the generated folder, and warns",
    { timeout: 180_000 },
    async () => {
      const root = hostedShop();
      expect((await generate(root)).errors).toEqual([]);
      const folder = join(root, "stackra-encore/shop");
      symlinkSync(join(root, "stackra-encore/shop/api.ts"), join(folder, "to-file.ts"));
      symlinkSync(join(root, "src"), join(folder, "to-folder"));
      symlinkSync(join(root, "no-such-file.ts"), join(folder, "broken.ts"));
      // The notice only in the body, not in the opening comment: an authored file.
      writeFileSync(
        join(folder, "quoted.ts"),
        `/** Mine. */\n\n\n// copied text: ${GENERATED_NOTICE}\nexport const quoted = 1;\n`,
      );
      const kept = ["broken.ts", "quoted.ts", "to-file.ts", "to-folder"];
      const run = await generate(root);
      expect(run.errors).toEqual([]);
      expect(
        (run.warnings ?? [])
          .filter((warning) => warning.code === "generated_folder_authored_file")
          .map((warning) => warning.file)
          .sort(),
      ).toEqual(kept.map((name) => `stackra-encore/shop/${name}`));
      for (const name of kept) expect(lstatSync(join(folder, name))).toBeDefined();
      expect(lstatSync(join(folder, "to-folder")).isSymbolicLink()).toBe(true);
      // Nothing behind a link is touched: the linked folder and file are still there.
      expect(existsSync(join(root, "src/node"))).toBe(true);
      expect(existsSync(join(root, "stackra-encore/shop/api.ts"))).toBe(true);
    },
  );

  // Runs last (vitest keeps a file's order): every earlier case's workspace, the dangling link among them, is gone, so
  // a `stackra validate` after the tests walks no broken link (STA-3274).
  it("leaves no workspace of an earlier case behind", () => {
    expect(readdirSync(runFolder)).toEqual([]);
  });
});
