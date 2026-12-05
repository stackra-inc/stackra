/**
 * Stackra file contract:
 * Purpose: tests of `encoreBundleOf` (STA-3273, round 6), on a workspace written to a temporary folder: a member of a
 *          host app bundles every host-app member's key, sorted, including an adopted-name member (its key is the
 *          folder's, never the engine name); a standalone service bundles only itself; a package bundles nothing.
 * Boundary: test only; writes a throwaway workspace under the system temp folder, removed after each case.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05); STA-3273.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { encoreBundleOf } from "#node/functions/encore-bundle-of.function";

/** The throwaway workspace of the running case. */
let root = "";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-bundle-of-"));
  write("pnpm-workspace.yaml", 'packages:\n  - "services/**"\n');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes `content` at `path` under the workspace, creating its folders. */
function write(path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** A member at `folder` whose `stackra.config.ts` calls `call` with `options`. */
function member(folder: string, call = "defineService", options = "{}"): void {
  write(
    `${folder}/package.json`,
    JSON.stringify({ name: `@bundle/${folder.replaceAll("/", "-")}`, version: "0.0.0" }),
  );
  write(
    `${folder}/stackra.config.ts`,
    `import { ${call} } from "@stackra/contracts";\n\nexport default ${call}(${options});\n`,
  );
}

describe(encoreBundleOf, () => {
  it("bundles every member key of the host app, an adopted engine name keeping its folder's key", () => {
    write("services/encore.app", '{ "id": "", "lang": "typescript" }\n');
    write("services/package.json", JSON.stringify({ name: "@bundle/host", version: "0.0.0" }));
    member("services/shop", "defineService", '{ encore: { service: "orders" } }');
    member("services/example");
    expect(encoreBundleOf(join(root, "services/shop"))).toEqual(["example", "shop"]);
    expect(encoreBundleOf(join(root, "services/example"))).toEqual(["example", "shop"]);
  });

  it("bundles only itself for a standalone service, and nothing for a package", () => {
    member("services/billing");
    member("services/kit", "definePackage");
    expect(encoreBundleOf(join(root, "services/billing"))).toEqual(["billing"]);
    expect(encoreBundleOf(join(root, "services/kit"))).toBeUndefined();
  });
});
