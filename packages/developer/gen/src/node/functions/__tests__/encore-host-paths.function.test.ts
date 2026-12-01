/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreHostPaths` and `encoreHostMembers`: the app's tsconfig gets every Stackra service
 *          member's `#` imports (members in path order, targets relative to the app, a condition object's `node`
 *          target), whichever member runs; a hand-written Encore service, a package, a v2 service and the app's
 *          `node_modules` are not members; an app without tsconfig.json, without `compilerOptions` or with another
 *          `baseUrl` is `encore_host_tsconfig`.
 * Boundary: test only; writes small trees under `<gen>/.cache/encore-host-paths/` (gitignored).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-11-30); STA-2932.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { encoreHostMembers } from "#node/functions/encore-host-members.function";
import { encoreHostPaths } from "#node/functions/encore-host-paths.function";

/** The gen package root. */
const GEN_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

/** Counts the trees this process wrote, so tests never share a folder. */
let written = 0;

/** A member's package.json with `imports`. */
const member = (name: string, imports: Record<string, unknown>): string =>
  JSON.stringify({ name, version: "1.0.0", imports });

const SERVICE_CONFIG =
  'import { defineService } from "@stackra/contracts";\n\nexport default defineService({});\n';

/** An Encore app folder `services` with the given files; returns its path. */
function app(files: Readonly<Record<string, string>>): string {
  written += 1;
  const host = join(
    GEN_ROOT,
    ".cache",
    "encore-host-paths",
    `${process.pid}-${written}`,
    "services",
  );
  rmSync(host, { recursive: true, force: true });
  for (const [path, content] of Object.entries({
    "encore.app": '{ "id": "host", "lang": "typescript" }\n',
    "tsconfig.json": '{\n  "compilerOptions": {\n    "strict": true\n  }\n}\n',
    ...files,
  })) {
    mkdirSync(join(host, path, ".."), { recursive: true });
    writeFileSync(join(host, path), content);
  }
  return host;
}

const MEMBERS: Readonly<Record<string, string>> = {
  "sales/package.json": member("@acme/sales", {
    "#node/*": ["./src/node/*.ts", "./src/node/*.tsx"],
    "#stackra/*": { node: "./.stackra/gen/*.ts", default: "./other/*.ts" },
  }),
  "sales/stackra.config.ts": SERVICE_CONFIG,
  "academy/stock/package.json": member("@acme/stock", { "#node/*": "./src/node/*.ts" }),
  "academy/stock/stackra.config.ts": SERVICE_CONFIG,
  // Not members: a hand-written Encore service, a package, a v2 service and installed dependencies.
  "plain/encore.service.ts": 'export default new Service("plain");\n',
  "plain/package.json": member("@acme/plain", { "#x/*": "./x/*.ts" }),
  "lib/stackra.config.ts":
    'import { definePackage } from "@stackra/contracts";\n\nexport default definePackage({});\n',
  "lib/package.json": member("@acme/lib", { "#lib/*": "./src/*.ts" }),
  "v2/stackra.config.ts": SERVICE_CONFIG,
  "v2/package.json": member("@acme/v2", { "#v2/*": "./src/*.ts" }),
  "v2/src/main.ts": "export {};\n",
  "node_modules/dep/stackra.config.ts": SERVICE_CONFIG,
  "node_modules/dep/package.json": member("dep", { "#dep/*": "./src/*.ts" }),
};

describe("encoreHostMembers", () => {
  it("finds the Stackra service members in path order, nothing else", () => {
    const host = app(MEMBERS);
    expect(encoreHostMembers(host)).toEqual([join(host, "academy/stock"), join(host, "sales")]);
  });
});

describe("encoreHostPaths", () => {
  it("writes every member's # imports into the app's tsconfig, the same for each member", () => {
    const host = app(MEMBERS);
    const { errors, files } = encoreHostPaths(join(host, "sales"), host);
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual(["../tsconfig.json"]);
    const parsed = JSON.parse((files[0]?.content ?? "").replaceAll(/^\s*\/\/.*$/gm, "")) as {
      compilerOptions: { paths: Record<string, string[]>; strict: boolean };
    };
    expect(parsed.compilerOptions).toEqual({
      paths: {
        "#node/*": [
          "./academy/stock/src/node/*.ts",
          "./sales/src/node/*.ts",
          "./sales/src/node/*.tsx",
        ],
        "#stackra/*": ["./sales/.stackra/gen/*.ts"],
      },
      strict: true,
    });
    const fromStock = encoreHostPaths(join(host, "academy/stock"), host);
    expect(fromStock.files.map((file) => [file.path, file.content])).toEqual([
      ["../../tsconfig.json", files[0]?.content],
    ]);
  });

  it("refuses an app without tsconfig.json, without compilerOptions, or with another baseUrl", () => {
    for (const [tsconfig, needle] of [
      [undefined, "has no tsconfig.json"],
      ['{ "extends": "./base.json" }\n', "no `compilerOptions`"],
      ['{ "compilerOptions": { "baseUrl": "./src" } }\n', "`baseUrl`"],
    ] as const) {
      const host = app(MEMBERS);
      if (tsconfig === undefined) rmSync(join(host, "tsconfig.json"));
      else writeFileSync(join(host, "tsconfig.json"), tsconfig);
      const { errors, files } = encoreHostPaths(join(host, "sales"), host);
      expect(files).toEqual([]);
      expect(errors.map((error) => [error.code, error.file])).toEqual([
        ["encore_host_tsconfig", "../tsconfig.json"],
      ]);
      expect(errors[0]?.message).toContain(needle);
    }
  });
});
