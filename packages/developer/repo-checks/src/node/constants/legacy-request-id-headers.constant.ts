/**
 * Stackra file contract:
 * Purpose: `LEGACY_REQUEST_ID_HEADERS`, the deprecation window of the request id header names a request id travelled in
 *          before `x-request-id` was the only one (ADR 0147 amendment of 2026-12-09): the old names, the release they
 *          stop being read in (`sunset`), and the one source file that may name them until then (`allowed`, the
 *          `@stackra/contracts` constant every reader goes through).
 * Boundary: a frozen constant `checkLegacyRequestIdHeaders` reads. The names are joined from their parts, so this
 *           file is not a hit of its own check, before or after the sunset.
 * Runtime: node
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id); STA-3949.
 */

/** The legacy request id header names, their sunset release and the one file that may name them before it. */
export const LEGACY_REQUEST_ID_HEADERS: {
  readonly names: readonly string[];
  readonly sunset: string;
  readonly allowed: readonly string[];
} = Object.freeze({
  names: Object.freeze([["x-figentra", "request", "id"].join("-")]),
  sunset: "0.38.0",
  allowed: Object.freeze([
    "packages/foundation/contracts/src/core/constants/legacy-request-id-headers.constant.ts",
  ]),
});
