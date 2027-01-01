/**
 * Stackra file contract:
 * Purpose: unit tests of `requestIdOf`: the canonical `x-request-id` first, a legacy `x-figentra-request-id` after it
 *          (one release), a value that is not a plain id skipped, and no id at all.
 * Boundary: test only; plain `Headers`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (amendment of 2026-12-09: one correlation id); STA-3949.
 */
import { describe, expect, it } from "@stackra/testing";

import { LEGACY_REQUEST_ID_HEADERS } from "#core/constants/legacy-request-id-headers.constant";
import { REQUEST_ID_HEADER } from "#core/constants/request-id-header.constant";
import { requestIdOf } from "#core/functions/request-id-of.function";

const [legacy = ""] = LEGACY_REQUEST_ID_HEADERS;

describe(requestIdOf, () => {
  it("reads the one request id header", () => {
    expect(REQUEST_ID_HEADER).toBe("x-request-id");
    expect(requestIdOf(new Headers({ [REQUEST_ID_HEADER]: "req_7f3a" }))).toBe("req_7f3a");
  });

  it("prefers the canonical header and accepts a legacy one alone", () => {
    expect(requestIdOf(new Headers({ [REQUEST_ID_HEADER]: "new", [legacy]: "old" }))).toBe("new");
    expect(requestIdOf(new Headers({ [legacy]: "0b1c-legacy" }))).toBe("0b1c-legacy");
  });

  it("skips a value that is not a plain id and answers undefined with none", () => {
    expect(requestIdOf(new Headers({ [REQUEST_ID_HEADER]: "not an id", [legacy]: "ok" }))).toBe(
      "ok",
    );
    expect(requestIdOf(new Headers({ [REQUEST_ID_HEADER]: "x".repeat(129) }))).toBeUndefined();
    expect(requestIdOf(new Headers())).toBeUndefined();
  });
});
