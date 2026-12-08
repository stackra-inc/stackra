/**
 * Stackra file contract:
 * Purpose: `EgressDenialReason`, why the egress gateway refused a request: the host is on the platform floor (`floor`),
 *          not on the task's allow-list (`not_allowed`), the scheme is not HTTP(S) (`scheme`), the URL cannot be read
 *          or carries user info (`url`), the response passed the size cap (`too_large`), or the reference names no
 *          task (`no_policy`).
 * Boundary: a type only; the audit entry and `EgressDeniedError` both carry it.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4).
 */

/** Why a request was denied. */
export type EgressDenialReason =
  | "floor"
  | "not_allowed"
  | "scheme"
  | "url"
  | "too_large"
  | "no_policy";
