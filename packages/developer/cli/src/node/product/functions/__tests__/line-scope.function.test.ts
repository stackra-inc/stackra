/**
 * Stackra file contract:
 * Purpose: unit tests of `lineScope` and `scopeOfLine`: the flag first, then `STACKRA_LINE_SCOPE`, then the product
 *          packages' scope, then `@stackra` when every line is Stackra's, a refusal when nothing names one; a
 *          `stackra/*` line is always `@stackra`.
 * Boundary: test only; sets and restores one environment variable.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0481 (decision 4; amendment of 2026-12-04: one scope per owner,
 *                     `stackra/*` is `@stackra`).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { lineScope } from "#node/product/functions/line-scope.function";
import { scopeOfLine } from "#node/product/functions/scope-of-line.function";

afterEach(() => {
  delete process.env["STACKRA_LINE_SCOPE"];
});

describe("lineScope", () => {
  it("takes the flag, then the environment, then the packages' scope", () => {
    process.env["STACKRA_LINE_SCOPE"] = "@env";
    expect(lineScope("@flag", ["@figentra/a"])).toBe("@flag");
    expect(lineScope(undefined, ["@figentra/a"])).toBe("@env");
    delete process.env["STACKRA_LINE_SCOPE"];
    expect(lineScope(undefined, ["plain", "@figentra/a"])).toBe("@figentra");
  });

  it("refuses when nothing names a scope", () => {
    expect(() => lineScope(undefined, ["plain"])).toThrow(CliUsageError);
    // One product line among Stackra's still needs the product's scope.
    expect(() => lineScope(undefined, [], ["stackra", "os"])).toThrow(CliUsageError);
  });

  it("answers @stackra when every line the app names is Stackra's and nothing else names a scope", () => {
    // A created app has no product packages and only stackra/console@0 (ADR 0515).
    expect(lineScope(undefined, [], ["stackra"])).toBe("@stackra");
    expect(lineScope("@acme", [], ["stackra"])).toBe("@acme");
  });
});

describe("scopeOfLine", () => {
  it("keeps @stackra for a Stackra line and the product's scope for any other owner", () => {
    expect(scopeOfLine("stackra", "@figentra")).toBe("@stackra");
    expect(scopeOfLine("os", "@figentra")).toBe("@figentra");
  });
});
