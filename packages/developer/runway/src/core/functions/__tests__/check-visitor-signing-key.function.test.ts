/**
 * Stackra file contract:
 * Purpose: unit tests of `checkVisitorSigningKey` and `visitorSigningKeyWarnings` (STA-3968): a `vault` section that
 *          does not declare the key passes (Runway adds and makes it); a declaration limited to some environments is a
 *          finding for each deployed environment it leaves out, never for `dev`; a root with no `vault` section and
 *          deployed environments is a warning, none with a section.
 * Boundary: test only; pure functions over parsed runways.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3968.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkVisitorSigningKey } from "#core/functions/check-visitor-signing-key.function";
import { visitorSigningKeyWarnings } from "#core/functions/visitor-signing-key-warnings.function";
import { parseRunway } from "#core/functions/parse-runway.function";

/** A root runway with `environments` and, when given, `vault`. */
const rootWith = (environments: Record<string, unknown>, vault?: unknown) =>
  parseRunway("root", {
    version: 3,
    project: "acme",
    environments,
    ...(vault === undefined ? {} : { vault }),
  });

describe("checkVisitorSigningKey", () => {
  it("passes a vault section that leaves the key to Runway", () => {
    expect(checkVisitorSigningKey(rootWith({ staging: {}, production: {} }, {}))).toEqual([]);
  });

  it("finds each deployed environment a declaration leaves out, never dev", () => {
    const root = rootWith(
      { dev: {}, staging: {}, production: {} },
      {
        secrets: {
          STACKRA_VISITOR_SIGNING_KEY: { generate: "hmac-key", environments: ["staging"] },
        },
      },
    );
    expect(checkVisitorSigningKey(root)).toEqual([
      {
        path: "vault.secrets.STACKRA_VISITOR_SIGNING_KEY.environments",
        message: expect.stringMatching(
          /^production would deploy without STACKRA_VISITOR_SIGNING_KEY/,
        ),
      },
    ]);
    const all = rootWith(
      { dev: {}, staging: {}, production: {} },
      {
        secrets: {
          STACKRA_VISITOR_SIGNING_KEY: {
            generate: "hmac-key",
            environments: ["staging", "production"],
          },
        },
      },
    );
    expect(checkVisitorSigningKey(all)).toEqual([]);
  });

  it("warns a root with deployed environments and no vault section, and nothing with one", () => {
    expect(visitorSigningKeyWarnings(rootWith({ staging: {}, production: {} }))).toEqual([
      {
        path: "vault",
        message: expect.stringContaining("staging, production need STACKRA_VISITOR_SIGNING_KEY"),
      },
    ]);
    expect(visitorSigningKeyWarnings(rootWith({ dev: {} }))).toEqual([]);
    expect(visitorSigningKeyWarnings(rootWith({ staging: {} }, {}))).toEqual([]);
    expect(checkVisitorSigningKey(rootWith({ staging: {} }))).toEqual([]);
  });
});
