/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveBaseUrl`: a label placeholder, a whole-host placeholder, path and query placeholders
 *          (percent-encoded) and a whole-URL placeholder resolve; a missing value, a host value that is not one DNS
 *          label (the audit's `x@svc.internal/#` included), a whole host that is not a host name, and a result that
 *          leaves the declared domain, scheme or port are refused without naming the value.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 6); ADR 0308 (rules 4 and 11).
 */
import { describe, expect, it } from "@stackra/testing";

import { resolveBaseUrl } from "#core/functions/resolve-base-url.function";

/** A lookup over `values`. */
const from =
  (values: Readonly<Record<string, string>>) =>
  (name: string): string | undefined =>
    values[name];

describe(resolveBaseUrl, () => {
  it("fills label, whole-host, path, query and whole-URL placeholders", () => {
    expect(resolveBaseUrl("https://{region}.api.example.com/v1", from({ region: "eu-1" }))).toBe(
      "https://eu-1.api.example.com/v1",
    );
    expect(
      resolveBaseUrl("https://api-{region}.example.com:8443/v1", from({ region: "gcc" })),
    ).toBe("https://api-gcc.example.com:8443/v1");
    expect(resolveBaseUrl("https://{host}/api/v1", from({ host: "sign.acme.example" }))).toBe(
      "https://sign.acme.example/api/v1",
    );
    expect(
      resolveBaseUrl(
        "https://api.example.com/accounts/{account}?site={site}",
        from({ account: "a/b?c#d", site: "x&y=z" }),
      ),
    ).toBe("https://api.example.com/accounts/a%2Fb%3Fc%23d?site=x%26y%3Dz");
    expect(resolveBaseUrl("{endpoint}", from({ endpoint: "http://speech.internal:8080" }))).toBe(
      "http://speech.internal:8080",
    );
  });

  it("refuses a host value that would move the host, without naming the value", () => {
    for (const region of [
      "x@svc.internal/#",
      "eu.evil.example",
      "EU",
      "",
      "a b",
      "eu:8080",
      "a".repeat(64),
    ]) {
      expect(
        () => resolveBaseUrl("https://{region}.api.example.com/v1", from({ region })),
        region,
      ).toThrow(/\{region\} in the baseUrl host must be one DNS label/);
      expect(() =>
        resolveBaseUrl("https://{region}.api.example.com/v1", from({ region })),
      ).not.toThrow(region === "" ? /^$/ : region);
    }
    for (const host of ["x@svc.internal/#", "localhost", "evil.example:1", "[::1]", "a.b/c"])
      expect(() => resolveBaseUrl("https://{host}/api", from({ host })), host).toThrow(
        /must be a host name/,
      );
  });

  it("refuses a missing value and a template it cannot read", () => {
    expect(() => resolveBaseUrl("https://{region}.api.example.com", from({}))).toThrow(
      /\{region\} has no value/,
    );
    expect(() => resolveBaseUrl("api.example.com/{x}", from({ x: "1" }))).toThrow(
      /not an absolute URL template/,
    );
  });
});
