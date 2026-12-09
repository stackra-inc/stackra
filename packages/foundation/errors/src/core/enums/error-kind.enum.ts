/**
 * Stackra file contract:
 * Purpose: `ErrorKind`, the ten kinds a refusal takes (`Refusal({ kind: ErrorKind.NotFound })`), each carrying its
 *          envelope category, its HTTP status, whether a refusal of that kind is retryable by default, and the
 *          RFC 9457 `title` of its problem details (one fixed English phrase per kind, never the refusal's own
 *          message, so a title can never leak what the refusal carries).
 * Boundary: an `Enum.of` value plus the type of the same name. The ten kinds are the ten categories of ADR 0140; only
 *           `FailedPrecondition` (code `failed_precondition`) reports a category spelled differently,
 *           `precondition_failed`, as the committed manifests record. A new kind is an ADR change (0140). This meta
 *           is the one error table: `problemOf` and `problemTable` read it, and every transport (HTTP raw and typed,
 *           the gateway Worker, OpenAPI, the client and SDK decoders) reads one of those, so nothing writes a status
 *           or a title by hand (ADR 0232 amendment of 2026-12-09).
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (decisions 2 and 3, as amended by 0294), ADR 0232 (amendment of 2026-12-09: RFC 9457
 *                     problem details), ADR 0294 (decision 16), ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * The kinds of a refusal. Read a kind's data with `Enum.meta(ErrorKind, kind)`.
 *
 * @example
 * Enum.meta(ErrorKind, ErrorKind.FailedPrecondition);
 * // { category: "precondition_failed", title: "Precondition failed", httpStatus: 412, retryable: false }
 */
export const ErrorKind = Enum.of({
  /** The input broke a field rule; the envelope's `fieldErrors` name the fields. */
  Validation: [
    "validation",
    { category: "validation", title: "Invalid input", httpStatus: 400, retryable: false },
  ],
  /** No verified caller; signing in may change the answer. */
  Unauthenticated: [
    "unauthenticated",
    {
      category: "unauthenticated",
      title: "Authentication required",
      httpStatus: 401,
      retryable: false,
    },
  ],
  /** The tenant is not entitled to a runtime-gated feature (0139). */
  EntitlementRequired: [
    "entitlement_required",
    {
      category: "entitlement_required",
      title: "Entitlement required",
      httpStatus: 402,
      retryable: false,
    },
  ],
  /** The caller may not do this. */
  Forbidden: [
    "forbidden",
    { category: "forbidden", title: "Forbidden", httpStatus: 403, retryable: false },
  ],
  /** Nothing the caller may see has this reference. */
  NotFound: [
    "not_found",
    { category: "not_found", title: "Not found", httpStatus: 404, retryable: false },
  ],
  /** The state of a record forbids the change. */
  Conflict: [
    "conflict",
    { category: "conflict", title: "Conflict", httpStatus: 409, retryable: false },
  ],
  /** A precondition of the call does not hold. */
  FailedPrecondition: [
    "failed_precondition",
    {
      category: "precondition_failed",
      title: "Precondition failed",
      httpStatus: 412,
      retryable: false,
    },
  ],
  /** Too many calls; retry after the limit resets. */
  RateLimited: [
    "rate_limited",
    { category: "rate_limited", title: "Too many requests", httpStatus: 429, retryable: true },
  ],
  /** A dependency is down or timed out; a retry may succeed. */
  Unavailable: [
    "unavailable",
    {
      category: "unavailable",
      title: "Service unavailable",
      httpStatus: 503,
      retryable: true,
    },
  ],
  /** A bug; never the caller's fault. */
  Internal: [
    "internal",
    { category: "internal", title: "Internal error", httpStatus: 500, retryable: false },
  ],
});

/** One of the codes above. */
export type ErrorKind = Enum.Value<typeof ErrorKind>;
