/**
 * Stackra file contract:
 * Purpose: `DevOnlyValue`, one field's rule for `refuseDevOnly`: which of its values run only in `dev` and `test`
 *          (`memory` unless named), what that value loses outside them, and what a deployed environment selects
 *          instead (STA-3944).
 * Boundary: data only; the message `refuseDevOnly` writes reads `why` and `select` as given, so each is a phrase, not
 *           a sentence.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 5; amendment of 2026-12-09); ADR 0266 (decision 2); STA-3944.
 */

/** A field whose dev-only values a deployed environment refuses. */
export interface DevOnlyValue {
  /** The values allowed only in `dev` and `test`; `["memory"]` when left out. */
  readonly values?: readonly string[];

  /**
   * What the value does wrong in a deployment, after "the `<value>` driver": `keeps the tenants in one process and
   * loses them on restart`.
   */
  readonly why: string;

  /** The value or values a deployed environment selects instead: `postgres`, `valkey or postgres`. */
  readonly select: string;
}
