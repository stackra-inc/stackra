/**
 * Stackra file contract:
 * Purpose: unit tests of `runnersOf`: no `providers.runners` block is no runner; a valid block parses into runners in
 *          key order with their keys; an http vault, a non-UUID identity, a relative or `..` credential path, an empty
 *          or repeated environment list and an unknown key are refused at their `providers.runners.…` paths.
 * Boundary: test only; pure inputs, no file and no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0523 (amendment of 2026-12-09); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { runnersOf } from "#core/functions/runners-of.function";

/** The build box as the OS root runway would list it. */
const BOX = {
  vault: "https://vault.figentra.com",
  identityId: "4f6c2a52-8a1e-4f43-9a55-0e6b7e1c2d3f",
  identityName: "tanel-build-runway",
  credentials: "/etc/stackra/runner/universal-auth.json",
  environments: ["staging"],
};

/** The issue paths a block is refused with. */
function pathsOf(runners: unknown): string[] {
  try {
    runnersOf({ runners });
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map((issue) => issue.path);
    throw error;
  }
  return [];
}

describe("runnersOf", () => {
  it("answers no runner when the root names none", () => {
    expect(runnersOf(undefined)).toEqual([]);
    expect(runnersOf({ github: { org: "figentra", repo: "os" } })).toEqual([]);
  });

  it("parses each runner with its key, in key order", () => {
    const runners = runnersOf({
      runners: { "build-box": BOX, "another-box": { ...BOX, environments: ["preview"] } },
    });
    expect(runners.map((runner) => runner.key)).toEqual(["another-box", "build-box"]);
    expect(runners[1]).toEqual({ key: "build-box", ...BOX });
  });

  it("refuses an unsafe or malformed runner at its path", () => {
    expect(pathsOf({ "build-box": { ...BOX, vault: "http://vault.figentra.com" } })).toEqual([
      "providers.runners.build-box.vault",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, vault: "https://vault.figentra.com/api" } })).toEqual([
      "providers.runners.build-box.vault",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, identityId: "tanel-build-runway" } })).toEqual([
      "providers.runners.build-box.identityId",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, credentials: "runner.json" } })).toEqual([
      "providers.runners.build-box.credentials",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, credentials: "/etc/../tmp/runner.json" } })).toEqual([
      "providers.runners.build-box.credentials",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, environments: [] } })).toEqual([
      "providers.runners.build-box.environments",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, environments: ["staging", "staging"] } })).toEqual([
      "providers.runners.build-box.environments",
    ]);
    expect(pathsOf({ "build-box": { ...BOX, clientSecret: "x" } })).toEqual([
      "providers.runners.build-box",
    ]);
    expect(pathsOf({ BuildBox: BOX })).toEqual(["providers.runners.BuildBox"]);
  });
});
