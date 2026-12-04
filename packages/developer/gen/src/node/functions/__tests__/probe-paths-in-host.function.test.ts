/**
 * Stackra file contract:
 * Purpose: tests of `probePathsInHost` on a host app written to a temporary folder: a hand-written service's route on
 *          `/healthz` and another Stackra member's endpoint on `/readyz` are refused as `probe_path_taken`, naming the
 *          file; the owner's own `stackra-encore` output (its previous probe routes) and a route elsewhere are not.
 * Boundary: test only; writes a throwaway host app under the system temp folder, removed after each case.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05: the probe routes); STA-3274
 *                     (review MEDIUM-2).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { probePathsInHost } from "#node/functions/probe-paths-in-host.function";

/** The throwaway host app of the running case (`<root>/services`). */
let root = "";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-probe-paths-"));
  write("services/encore.app", '{ "id": "", "lang": "typescript" }\n');
  write("services/package.json", JSON.stringify({ name: "@probe/host", version: "0.0.0" }));
  for (const name of ["sales", "stock"]) {
    write(
      `services/${name}/package.json`,
      JSON.stringify({ name: `@probe/${name}`, version: "0.0.0" }),
    );
    write(
      `services/${name}/stackra.config.ts`,
      'import { defineService } from "@stackra/contracts";\n\nexport default defineService({});\n',
    );
  }
  // The owner's previous output, probe routes included, is gen's own and never a collision.
  write(
    "services/sales/stackra-encore/sales/api.ts",
    'export const probeHealthz = api.raw({ method: "GET", path: "/healthz", expose: true, auth: false }, f);\n',
  );
  write(
    "services/plain/api.ts",
    'export const ping = api({ method: "GET", path: "/plain/ping" }, f);\n',
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes `content` at `path` under the temp folder, creating its folders. */
function write(path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

describe(probePathsInHost, () => {
  it("passes a host app whose other routes sit elsewhere", () => {
    expect(probePathsInHost(join(root, "services/sales"), join(root, "services"))).toEqual([]);
  });

  it("refuses a hand-written route and another member's endpoint on a probe path", () => {
    write(
      "services/plain/health.ts",
      "export const health = api({ method: \"GET\", path: '/healthz' }, f);\n",
    );
    write(
      "services/stock/stackra.manifest.json",
      JSON.stringify({
        actions: [{ key: "stock.ready@1", endpoint: { method: "GET", path: "/readyz" } }],
      }),
    );
    const errors = probePathsInHost(join(root, "services/sales"), join(root, "services"));
    expect(errors.map(({ code, file, subject }) => [code, file, subject])).toEqual([
      ["probe_path_taken", "../stock/stackra.manifest.json", "stock.ready@1"],
      ["probe_path_taken", "../plain/health.ts", "plain/health.ts"],
    ]);
  });
});
