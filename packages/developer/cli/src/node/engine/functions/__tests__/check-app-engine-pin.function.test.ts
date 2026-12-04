/**
 * Stackra file contract:
 * Purpose: unit tests of `checkAppEnginePin`: both package.json keys and the catalog are read through the shared
 *          resolver, `stackra.encore` still works with a deprecation line, two root keys that disagree are refused, a
 *          different version is refused naming both versions and where it is written (the old key with the advice to
 *          move to the new one), a service whose own `encore.dev` differs is refused, and a workspace that names none
 *          is accepted.
 * Boundary: test only; writes throwaway package files in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3270.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";
import { checkAppEnginePin } from "#node/engine/functions/check-app-engine-pin.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-pin-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const pkg = (stackra: Record<string, string>): void =>
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "app", stackra }));

describe("checkAppEnginePin", () => {
  it("accepts the pinned version under either key or the catalog, warning on the old key", () => {
    pkg({ engine: "1.58.10" });
    expect(checkAppEnginePin(root, "1.58.10")).toBeUndefined();
    pkg({ encore: "1.58.10" });
    expect(checkAppEnginePin(root, "1.58.10")).toMatch(
      /stackra\.encore is deprecated.*stackra\.engine/,
    );
    pkg({});
    expect(checkAppEnginePin(root, "1.58.10")).toBeUndefined();
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.10\n");
    expect(checkAppEnginePin(root, "1.58.10")).toBeUndefined();
  });

  it("refuses another version, naming both versions and where it is written", () => {
    pkg({ encore: "1.58.8" });
    expect(() => checkAppEnginePin(root, "1.58.10")).toThrow(EngineVersionMismatchError);
    expect(() => checkAppEnginePin(root, "1.58.10")).toThrow(
      /1\.58\.10.*stackra\.encore is 1\.58\.8: set stackra\.engine to 1\.58\.10 and remove stackra\.encore/,
    );
    pkg({ engine: "1.58.9" });
    expect(() => checkAppEnginePin(root, "1.58.10")).toThrow(
      /stackra\.engine is 1\.58\.9: make it 1\.58\.10/,
    );
    pkg({});
    writeFileSync(join(root, "pnpm-workspace.yaml"), "catalog:\n  encore.dev: 1.58.8\n");
    expect(() => checkAppEnginePin(root, "1.58.10")).toThrow(
      /default catalog's encore\.dev .* is 1\.58\.8/,
    );
  });

  it("refuses two root keys that disagree", () => {
    pkg({ engine: "1.58.10", encore: "1.58.8" });
    expect(() => checkAppEnginePin(root, "1.58.10")).toThrow(
      /stackra\.engine to 1\.58\.10 and stackra\.encore to 1\.58\.8/,
    );
  });

  it("refuses a service whose own encore.dev differs, and leaves a non-literal spec to the repository check", () => {
    pkg({ engine: "1.58.10" });
    const service = join(root, "services", "orders");
    mkdirSync(service, { recursive: true });
    const deps = (pin: string): void =>
      writeFileSync(
        join(service, "package.json"),
        JSON.stringify({ dependencies: { "encore.dev": pin } }),
      );
    deps("1.58.8");
    expect(() => checkAppEnginePin(root, "1.58.10", service)).toThrow(
      /dependencies\.encore\.dev is 1\.58\.8/,
    );
    deps("1.58.10");
    expect(checkAppEnginePin(root, "1.58.10", service)).toBeUndefined();
    deps("catalog:");
    expect(checkAppEnginePin(root, "1.58.10", service)).toBeUndefined();
  });
});
