/**
 * Stackra file contract:
 * Purpose: unit tests of `vaultEnvironmentOf` (STA-3858): a `vault.environments` entry wins, then the defaults
 *          (`production` → `prod`, `preview` → `staging`), then the runway environment's own name; and it needs the
 *          `vault` section only, so a caller without the rest of the root (`readDataDeclaration`) gets the layout's answer.
 * Boundary: test only; a pure function over a `vault` section, nothing is read or written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { describe, expect, it } from "@stackra/testing";

import { vaultEnvironmentOf } from "#core/functions/vault-environment-of.function";

describe("vaultEnvironmentOf", () => {
  it.each([
    ["dev", "dev"],
    ["preview", "staging"],
    ["staging", "staging"],
    ["production", "prod"],
    ["qa", "qa"],
  ])("maps %s to %s by default", (environment, expected) => {
    expect(vaultEnvironmentOf({ project: "pay-prod" }, environment)).toBe(expected);
  });

  it("takes the section's own entry over the default", () => {
    expect(
      vaultEnvironmentOf(
        { project: "pay-prod", environments: { production: "live" } },
        "production",
      ),
    ).toBe("live");
  });
});
