/**
 * Stackra file contract:
 * Purpose: unit tests of `engineReferencePin` and of the repository check that uses it: `stackra.engine` first, then
 *          the deprecated `stackra.encore`, then the default catalog, each with its source; both keys set to different
 *          versions are refused naming both values; and a workspace that renamed the key to `stackra.engine` passes
 *          `structureFindings`' service rule, which flags a service pinned to anything else (STA-3270).
 * Boundary: test only; `listMembers` is replaced, so no pnpm runs; the workspace is a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0091 (decision 2); ADR 0022 (test placement); STA-3270.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { encoreReferenceVersion } from "#node/functions/encore-reference-version.function";
import { engineReferencePin } from "#node/functions/engine-reference-pin.function";
import { structureFindings } from "#node/functions/structure-findings.function";

vi.mock("#node/functions/list-members.function", () => ({
  listMembers: (root: string) => [
    { name: "root", dir: "", path: root },
    { name: "@acme/service-orders", dir: "services/orders", path: join(root, "services/orders") },
  ],
}));

const catalog = "catalog:\n  encore.dev: 1.58.8\n";
let root = "";

afterEach(() => {
  if (root !== "") rmSync(root, { recursive: true, force: true });
});

/** A temporary workspace with one service pinned to `servicePin`, whose root package.json holds `stackra`. */
function workspace(stackra: Record<string, string>, servicePin: string): string {
  root = mkdtempSync(join(tmpdir(), "repo-checks-engine-"));
  const files: Record<string, string> = {
    "package.json": JSON.stringify({ name: "root", stackra }),
    "services/orders/package.json": JSON.stringify({
      name: "@acme/service-orders",
      dependencies: { "encore.dev": servicePin },
    }),
    "services/orders/tsconfig.json": JSON.stringify({ compilerOptions: { paths: {} } }),
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** The service rule's findings that are about the `encore.dev` pin. */
async function pinFindings(at: string): Promise<string[]> {
  const findings = await structureFindings(
    { root: at, files: ["package.json"] },
    { ci: false, warn: () => {} },
  );
  return findings
    .filter((finding) => finding.rule === "service" && finding.text.includes("encore.dev"))
    .map((finding) => finding.text);
}

describe("engineReferencePin", () => {
  it("reads stackra.engine, then stackra.encore, then the catalog, naming the source", () => {
    expect(engineReferencePin('{"stackra":{"engine":"1.58.10"}}', catalog)).toEqual({
      version: "1.58.10",
      source: "stackra.engine",
    });
    expect(
      engineReferencePin('{"stackra":{"engine":"1.58.10","encore":"1.58.10"}}', catalog),
    ).toEqual({
      version: "1.58.10",
      source: "stackra.engine",
    });
    expect(engineReferencePin('{"stackra":{"encore":"1.58.9"}}', catalog)).toEqual({
      version: "1.58.9",
      source: "stackra.encore",
    });
    expect(engineReferencePin('{"name":"x"}', catalog)).toEqual({
      version: "1.58.8",
      source: "catalog",
    });
    expect(engineReferencePin(undefined, undefined)).toBeUndefined();
    expect(encoreReferenceVersion('{"stackra":{"engine":"1.58.10"}}', catalog)).toBe("1.58.10");
  });

  it("refuses two root keys that disagree, naming both values", () => {
    expect(() =>
      engineReferencePin('{"stackra":{"engine":"1.58.10","encore":"1.58.8"}}', undefined),
    ).toThrow(/stackra\.engine to 1\.58\.10 and stackra\.encore to 1\.58\.8/);
  });

  it("lets a workspace that renamed the key to stackra.engine pass the repository check", async () => {
    expect(await pinFindings(workspace({ engine: "1.58.10" }, "1.58.10"))).toEqual([]);
    rmSync(root, { recursive: true, force: true });
    expect(await pinFindings(workspace({ engine: "1.58.10" }, "1.58.8"))).toEqual([
      expect.stringContaining('dependencies.encore.dev = "1.58.8" must be the literal 1.58.10'),
    ]);
  });
});
