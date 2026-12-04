/**
 * Stackra file contract:
 * Purpose: tests of `generate` for a service inside an existing Encore app (STA-2932), on the golden `service` shop
 *          with the `encore-host-app` overlay (`services/encore.app`, the app's tsconfig.json, a hand-written
 *          `services/plain`): the member gets no `encore.app` and the app's tsconfig gets its `#` paths; its
 *          `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` output is committed, so `--check` reports a missing
 *          file there, a changed one, a leftover in `stackra-encore/` and a drifted tsconfig block, and a write run
 *          restores them and deletes the leftover gen wrote (its header says so) while an authored file there is kept
 *          and warned as `generated_folder_authored_file`, and the runtime's `.encore/` folders survive (plan item V2); an `encore.app` an earlier run wrote at the member root is reported
 *          and deleted, an authored one is `encore_app_nested`; a runtime dependency the app's package.json leaves out
 *          is `encore_host_dependency_missing`; git ignoring the committed output is the warning
 *          `encore_output_ignored`.
 * Boundary: test only; copies the golden inputs to `.cache/encore-host-app/` (gitignored) and runs gen there; the
 *           ignore case runs `git init` in its own copy.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-11-30); ADR 0294 (decision 22: `--check`);
 *                     STA-2932; plan item V2 (A6).
 */
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { generate } from "#node/functions/generate.function";

/** Where the golden inputs live and where these copies run. */
const GOLDEN = fileURLToPath(new URL("../../../__golden__/", import.meta.url));
const CACHE = fileURLToPath(new URL("../../../.cache/encore-host-app/", import.meta.url));

/** Counts the workspaces this process wrote, so tests never share one. */
let written = 0;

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
  written += 1;
  const workspace = join(CACHE, `${process.pid}-${written}`);
  rmSync(workspace, { recursive: true, force: true });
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
        ["encore_app_nested", "encore.app"],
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
        ["encore_host_dependency_missing", "@stackra/actions"],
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
      ["encore_output_ignored", "warning"],
    ]);
    expect(ignored.warnings?.[0]?.file).toMatch(/^\.stackra\/(?:entry|gen)\//);

    writeFileSync(join(workspace, ".gitignore"), "node_modules/\n");
    expect((await generate(root)).warnings ?? []).toEqual([]);
  });
});
