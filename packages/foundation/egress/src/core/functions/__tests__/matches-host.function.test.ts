/**
 * Stackra file contract:
 * Purpose: unit tests of `matchesHost`: exact names, `*.` wildcards that match subdomains only, case and trailing dots
 *          ignored, and malformed wildcards that match nothing.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4); ADR 0546 (moved from @stackra/sandbox).
 */
import { describe, expect, it } from "@stackra/testing";

import { matchesHost } from "#core/functions/matches-host.function";

describe(matchesHost, () => {
  it("matches an exact name, ignoring case and a trailing dot", () => {
    expect(matchesHost("API.github.com.", "api.github.com")).toBe(true);
    expect(matchesHost("api.github.com", "github.com")).toBe(false);
  });

  it("matches subdomains with a wildcard, never the bare domain or a look-alike", () => {
    expect(matchesHost("registry.npmjs.org", "*.npmjs.org")).toBe(true);
    expect(matchesHost("a.b.npmjs.org", "*.npmjs.org")).toBe(true);
    expect(matchesHost("npmjs.org", "*.npmjs.org")).toBe(false);
    expect(matchesHost("evilnpmjs.org", "*.npmjs.org")).toBe(false);
  });

  it("matches nothing with a malformed entry", () => {
    for (const entry of ["*", "*.", "", "a*.example.com", "*.*.example.com"])
      expect(matchesHost("x.example.com", entry), entry).toBe(false);
  });
});
