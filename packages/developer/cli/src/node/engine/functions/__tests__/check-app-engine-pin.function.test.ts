/**
 * Stackra file contract:
 * Purpose: unit tests of `appEnginePin` and `checkAppEnginePin`: both package.json keys are read, `stackra.engine`
 *          wins when both exist, `stackra.encore` still works with a deprecation line, a different version is
 *          refused naming both versions and the key, and an app that names none is accepted.
 * Boundary: test only; writes throwaway package.json files in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 loop 1, step 5 (R16), items A49 and A56.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";
import { appEnginePin } from "#node/engine/functions/app-engine-pin.function";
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

describe("appEnginePin", () => {
  it("reads stackra.engine first, then the deprecated stackra.encore", () => {
    expect(appEnginePin('{"stackra":{"engine":"1.58.10","encore":"1.58.8"}}')).toEqual({
      version: "1.58.10",
      key: "engine",
    });
    expect(appEnginePin('{"stackra":{"encore":"1.58.10"}}')).toEqual({
      version: "1.58.10",
      key: "encore",
    });
    expect(appEnginePin('{"stackra":{}}')).toBeUndefined();
    expect(appEnginePin(undefined)).toBeUndefined();
    expect(appEnginePin("not json")).toBeUndefined();
  });
});

describe("checkAppEnginePin", () => {
  it("accepts the pinned version under either key, warning on the old one", () => {
    pkg({ engine: "1.58.10" });
    expect(checkAppEnginePin(root)).toBeUndefined();
    pkg({ encore: "1.58.10" });
    expect(checkAppEnginePin(root)).toMatch(/stackra\.encore is deprecated.*stackra\.engine/);
    pkg({});
    expect(checkAppEnginePin(root)).toBeUndefined();
  });

  it("refuses another version, naming both versions and the key", () => {
    pkg({ encore: "1.58.8" });
    expect(() => checkAppEnginePin(root)).toThrow(EngineVersionMismatchError);
    expect(() => checkAppEnginePin(root)).toThrow(/1\.58\.10.*stackra\.encore is 1\.58\.8/);
    // The neutral key wins even when the old one would pass.
    pkg({ engine: "1.58.9", encore: "1.58.10" });
    expect(() => checkAppEnginePin(root)).toThrow(/stackra\.engine is 1\.58\.9/);
  });
});
