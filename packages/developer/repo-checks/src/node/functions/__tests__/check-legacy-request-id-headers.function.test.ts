/**
 * Stackra file contract:
 * Purpose: unit tests of `checkLegacyRequestIdHeaders`: before 0.39.0 the legacy request id header may be named only
 *          by the contracts constant and a test, and is a finding anywhere else; from 0.39.0 on it is a finding
 *          everywhere, the constant and tests included; `x-request-id` is never one.
 * Boundary: test only; sources are inline strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (amendment of 2026-12-09: one correlation id); STA-3949.
 */
import { describe, expect, it } from "@stackra/testing";

import { LEGACY_REQUEST_ID_HEADERS } from "#node/constants/legacy-request-id-headers.constant";
import { checkLegacyRequestIdHeaders } from "#node/functions/check-legacy-request-id-headers.function";

const [legacy = ""] = LEGACY_REQUEST_ID_HEADERS.names;
const [constant = ""] = LEGACY_REQUEST_ID_HEADERS.allowed;
const READER = `const id = request.headers.get("${legacy}");`;

describe(checkLegacyRequestIdHeaders, () => {
  it("finds a source that reads the legacy name before the sunset, with its line", () => {
    const findings = checkLegacyRequestIdHeaders(
      "packages/x/src/core/a.ts",
      `// one\n${READER}`,
      "0.38.0",
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatch(
      /^packages\/x\/src\/core\/a\.ts:2: names the legacy request id header/,
    );
  });

  it("allows the contracts constant and a test until the sunset, and nothing from it on", () => {
    const test = "packages/x/src/core/__tests__/a.test.ts";
    expect(checkLegacyRequestIdHeaders(constant, `["${legacy}"]`, "0.38.4")).toEqual([]);
    expect(checkLegacyRequestIdHeaders(test, READER, "0.38.4")).toEqual([]);
    expect(checkLegacyRequestIdHeaders(test, READER)).toEqual([]);
    expect(checkLegacyRequestIdHeaders(constant, `["${legacy}"]`, "0.39.0")).toHaveLength(1);
    expect(checkLegacyRequestIdHeaders(test, READER, "1.0.0-rc.1")[0]).toMatch(
      /removed in 0\.38\.0/,
    );
  });

  it("leaves comment lines alone, so a file contract may name the old header", () => {
    const doc = `/**\n * Reads \`${legacy}\` until 0.39.0.\n */\n// the ${legacy} name\nconst a = 1;`;
    expect(checkLegacyRequestIdHeaders("packages/x/src/core/a.ts", doc, "0.39.0")).toEqual([]);
  });

  it("never finds the one header name", () => {
    expect(
      checkLegacyRequestIdHeaders(
        "packages/x/src/core/a.ts",
        'headers.get("x-request-id")',
        "9.0.0",
      ),
    ).toEqual([]);
  });
});
