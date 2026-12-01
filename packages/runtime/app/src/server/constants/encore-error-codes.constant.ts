/**
 * Stackra file contract:
 * Purpose: `ENCORE_ERROR_CODES`, the Encore `ErrCode` a typed Encore endpoint answers for each refusal kind, so the
 *          HTTP status Encore sends matches the one a raw adapter sends (`Enum.meta(ErrorKind, kind).httpStatus`) where
 *          Encore has that status: 400, 401, 403, 404, 409, 429, 500 and 503. Encore has no 402 or 412: an
 *          `entitlement_required` refusal is `permission_denied` (403) and a `precondition_failed` one
 *          `failed_precondition` (400); the envelope the answer carries as its details still names the category.
 * Boundary: data only; the codes are Encore's wire strings (`ErrCode` of `encore.dev/api`), so this package never
 *           imports Encore. The generated `http.ts` casts them to `ErrCode`.
 * Runtime: node
 * Governing contract: ADR 0237 (STA-2934 note: typed endpoints); ADR 0140 (the error envelope).
 */
import { ErrorKind } from "@stackra/errors";

/** Encore's error code per refusal kind. */
export const ENCORE_ERROR_CODES: Readonly<Record<ErrorKind, string>> = Object.freeze({
  [ErrorKind.Validation]: "invalid_argument",
  [ErrorKind.Unauthenticated]: "unauthenticated",
  [ErrorKind.EntitlementRequired]: "permission_denied",
  [ErrorKind.Forbidden]: "permission_denied",
  [ErrorKind.NotFound]: "not_found",
  [ErrorKind.Conflict]: "aborted",
  [ErrorKind.FailedPrecondition]: "failed_precondition",
  [ErrorKind.RateLimited]: "resource_exhausted",
  [ErrorKind.Unavailable]: "unavailable",
  [ErrorKind.Internal]: "internal",
});
