/**
 * Stackra file contract:
 * Purpose: unit tests of `vaultApiBase` (STA-3977 F9): an https URL is kept without its trailing slash; plain http is
 *          kept only for a loopback host; any other http URL, another scheme or a value that is not a URL is refused,
 *          naming the variable and never the value.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 7); STA-3977 (F9).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { vaultApiBase } from "#node/functions/vault-api-base.function";

describe(vaultApiBase, () => {
  it("keeps an https URL without its trailing slash", () => {
    expect(vaultApiBase("https://vault.example.com/", "INFISICAL_API_URL")).toBe(
      "https://vault.example.com",
    );
  });

  it.each(["http://localhost:8080", "http://127.0.0.1:8080/", "http://[::1]:8080"])(
    "keeps plain http on the loopback host %s",
    (value) => {
      expect(vaultApiBase(value, "INFISICAL_API_URL")).toBe(value.replace(/\/$/, ""));
    },
  );

  it.each([
    "http://vault.example.com",
    "http://10.0.0.5:8080",
    "ftp://vault.example.com",
    "not-a-url",
  ])("refuses %s naming the variable, never the value", (value) => {
    const run = () => vaultApiBase(value, "INFISICAL_API_URL");
    expect(run).toThrow(RunwayUnresolvedError);
    expect(run).toThrow(/^INFISICAL_API_URL must be an https:\/\/ URL/);
    expect(run).not.toThrow(value);
  });
});
