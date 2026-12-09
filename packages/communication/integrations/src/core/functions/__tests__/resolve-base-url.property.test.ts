/**
 * Stackra file contract:
 * Purpose: the property test of `resolveBaseUrl` (ADR 0546, Enforcement): for any string a tenant puts in a
 *          placeholder, the resolved base URL either is refused or keeps the template's scheme, port and host: a path
 *          or query value never changes the host at all, a label value only fills its own label, and no value adds a
 *          user name or password.
 * Boundary: test only; fast-check generates the values (arbitrary strings, URL metacharacters weighted in), so the
 *           audit's `x@svc.internal/#` and its relatives are tried on every run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0546 (decision 6 and Enforcement); ADR 0182 (unit tier); ADR 0022.
 */
import { describe, expect, it } from "@stackra/testing";
import * as fc from "fast-check";

import { resolveBaseUrl } from "#core/functions/resolve-base-url.function";

/** Strings rich in what moves a URL's host: `@`, `/`, `#`, `?`, `:`, `\`, dots, brackets, encodings, whitespace. */
const hostile = fc.oneof(
  fc.string(),
  fc.string({ unit: fc.constantFrom(..."@/#?:\\.[]%25 \t\nxXsvc.internal1-") }),
  fc.constantFrom(
    "x@svc.internal/#",
    "@169.254.169.254",
    "evil.example#",
    "a\\@b",
    "%2F%2Fevil",
    "eu-1",
  ),
);

/** The outcome of resolving `template` with every placeholder set to `value`: the URL, or undefined when refused. */
function outcome(template: string, value: string): URL | undefined {
  try {
    return new URL(resolveBaseUrl(template, () => value));
  } catch {
    return undefined;
  }
}

describe("resolveBaseUrl (property)", () => {
  it("never lets a path or query value change the host", () => {
    fc.assert(
      fc.property(hostile, (value) => {
        const url = outcome("https://api.example.com:8443/v1/{account}/items?site={site}", value);
        if (url === undefined) return;
        expect(url.protocol).toBe("https:");
        expect(url.hostname).toBe("api.example.com");
        expect(url.port).toBe("8443");
        expect(url.username + url.password).toBe("");
      }),
      { numRuns: 2000 },
    );
  });

  it("lets a label value fill only its own label of the declared domain", () => {
    fc.assert(
      fc.property(hostile, (value) => {
        const url = outcome("https://{region}.api.example.com/v1", value);
        if (url === undefined) return;
        expect(url.hostname).toBe(`${value}.api.example.com`);
        expect(url.port).toBe("");
        expect(url.username + url.password).toBe("");
        expect(url.pathname).toBe("/v1");
      }),
      { numRuns: 2000 },
    );
  });

  it("lets a whole-host value name a host and nothing more", () => {
    fc.assert(
      fc.property(hostile, (value) => {
        const url = outcome("https://{host}/api/v1", value);
        if (url === undefined) return;
        expect(url.hostname).toBe(value);
        expect(url.port).toBe("");
        expect(url.username + url.password).toBe("");
        expect(url.pathname).toBe("/api/v1");
      }),
      { numRuns: 2000 },
    );
  });
});
