/**
 * Stackra file contract:
 * Purpose: tests of `probePathsInHost` on a host app written to a temporary folder: a hand-written service's route on
 *          `/healthz` (in `.ts`, `.tsx` and `.mts`, with a trailing slash too), another Stackra member's endpoint on
 *          `/readyz` and another member's controller (from its committed endpoints file) are refused as
 *          `probe_path_taken`, naming the file; the owner's own `stackra-encore` output, another member's leftover
 *          generated probe endpoints, a route elsewhere, and a probe-path literal in a test or a client file outside a
 *          service's own source are not.
 * Boundary: test only; writes a throwaway host app under the system temp folder, removed after each case.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05: the probe routes); STA-3274
 *                     (review MEDIUM-2 and LOW-C).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { probePathsInHost } from "#node/functions/probe-paths-in-host.function";

/** The throwaway host app of the running case (`<root>/services`). */
let root = "";

/** Writes `content` at `path` under the temp folder, creating its folders. */
function write(path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** A generated endpoints file of a member with one raw endpoint `name` on `path`. */
const generated = (name: string, path: string): string =>
  `export const ${name} = api.raw(\n  { method: "GET", path: "${path}", expose: true, auth: false },\n  f,\n);\n`;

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
  // The owner's previous output, probe routes included, is gen's own and never a collision; so is another member's
  // leftover probe endpoint from a time it owned the probes.
  write("services/sales/stackra-encore/sales/api.ts", generated("probeHealthz", "/healthz"));
  write("services/stock/stackra-encore/stock/api.ts", generated("probeReadyz", "/readyz"));
  write("services/plain/encore.service.ts", 'export default new Service("plain");\n');
  write(
    "services/plain/api.ts",
    'export const ping = api({ method: "GET", path: "/plain/ping" }, f);\n',
  );
  // Never a service's own source: a client folder, a test and a spec beside a service.
  write("services/clients/health.ts", 'fetch({ path: "/healthz" });\n');
  write("services/plain/__tests__/api.test.ts", 'request({ path: "/readyz" });\n');
  write("services/plain/health.spec.ts", 'request({ path: "/readyz" });\n');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe(probePathsInHost, () => {
  it("passes a host app whose other routes sit elsewhere, and never reads tests or clients", () => {
    expect(probePathsInHost(join(root, "services/sales"), join(root, "services"))).toEqual([]);
  });

  it("refuses a hand-written route and another member's endpoint on a probe path", () => {
    write(
      "services/plain/health.tsx",
      "export const health = api({ method: \"GET\", path: '/healthz' }, f);\n",
    );
    write(
      "services/stock/stackra.manifest.json",
      JSON.stringify({
        actions: [{ key: "stock.ready@1", endpoint: { method: "GET", path: "/readyz" } }],
      }),
    );
    // The same action in the member's endpoints file is not reported twice.
    write("services/stock/stackra-encore/stock/api.ts", generated("stockReadyV1", "/readyz"));
    const errors = probePathsInHost(join(root, "services/sales"), join(root, "services"));
    expect(errors.map(({ code, file, subject }) => [code, file, subject])).toEqual([
      ["probe_path_taken", "../stock/stackra.manifest.json", "stock.ready@1"],
      ["probe_path_taken", "../plain/health.tsx", "plain/health.tsx"],
    ]);
  });

  it("refuses a trailing-slash route in an .mts file and another member's controller", () => {
    write("services/plain/ready.mts", 'export const ready = api({ path: "/healthz/" }, f);\n');
    write("services/stock/stackra-encore/stock/api.ts", generated("healthController", "/healthz"));
    const errors = probePathsInHost(join(root, "services/sales"), join(root, "services"));
    expect(errors.map(({ file, subject }) => [file, subject])).toEqual([
      ["../stock/stackra-encore/stock/api.ts", "stock#healthController"],
      ["../plain/ready.mts", "plain/ready.mts"],
    ]);
  });
});
